import type { Account, Transaction } from '@/db/schema';
import { formatMoney, money } from '@/features/money/money';

import { accountBalance, movementKind, planMovement, summarize } from '../ledger';

const NOW = '2026-12-12T15:00:00.000Z';

function idFactory() {
  let n = 0;
  return () => `id-${++n}`;
}

function account(overrides: Partial<Account> & Pick<Account, 'id'>): Account {
  return {
    updatedAt: NOW,
    deletedAt: null,
    version: 1,
    name: 'Cuenta',
    type: 'ahorros',
    currency: 'COP',
    openingBalanceMinor: 0,
    statementDay: null,
    ...overrides,
  };
}

const efectivo = account({ id: 'efectivo', name: 'Efectivo', type: 'efectivo', openingBalanceMinor: 18_000_000 });
const ahorros = account({ id: 'ahorros', name: 'Ahorros', openingBalanceMinor: 500_000_000 });
const accounts = new Map([efectivo, ahorros].map((a) => [a.id, a]));

function asStored(rows: ReturnType<typeof planMovement>['transactions']): Transaction[] {
  return rows.map((row) => ({
    deletedAt: null,
    version: 1,
    categoryId: null,
    note: null,
    transferId: null,
    ...row,
  })) as Transaction[];
}

describe('planMovement', () => {
  it('writes an expense as a negative transaction plus its outbox entry', () => {
    const plan = planMovement(
      {
        kind: 'gasto',
        accountId: 'efectivo',
        categoryId: 'transporte',
        amount: money(1_250_000n, 'COP'),
        occurredOn: '2026-12-12',
        description: 'Taxi',
      },
      accounts,
      { now: NOW, newId: idFactory() },
    );

    expect(plan.transactions).toEqual([
      expect.objectContaining({ id: 'id-1', accountId: 'efectivo', amountMinor: -1_250_000, currency: 'COP' }),
    ]);
    expect(plan.transfers).toEqual([]);
    expect(plan.outbox).toEqual([
      expect.objectContaining({ entity: 'transactions', entityId: 'id-1', operation: 'upsert' }),
    ]);
    expect(JSON.parse(plan.outbox[0].payload)).toMatchObject({ amount_minor: '-1250000', currency: 'COP' });
  });

  it('writes an income as a positive transaction', () => {
    const plan = planMovement(
      {
        kind: 'ingreso',
        accountId: 'ahorros',
        categoryId: 'salario',
        amount: money(420_000_000n, 'COP'),
        occurredOn: '2026-12-01',
        description: 'Salario',
      },
      accounts,
      { now: NOW, newId: idFactory() },
    );
    expect(plan.transactions[0].amountMinor).toBe(420_000_000);
  });

  it('writes a transfer as two linked transactions, the transfer and three outbox entries', () => {
    const plan = planMovement(
      {
        kind: 'traslado',
        fromAccountId: 'ahorros',
        toAccountId: 'efectivo',
        amount: money(20_000_000n, 'COP'),
        occurredOn: '2026-12-10',
        description: 'Retiro',
      },
      accounts,
      { now: NOW, newId: idFactory() },
    );

    const [salida, entrada] = plan.transactions;
    expect(salida).toMatchObject({ accountId: 'ahorros', amountMinor: -20_000_000, transferId: 'id-3' });
    expect(entrada).toMatchObject({ accountId: 'efectivo', amountMinor: 20_000_000, transferId: 'id-3' });
    expect(salida.categoryId).toBeNull();
    expect(plan.transfers).toEqual([
      expect.objectContaining({ id: 'id-3', fromTransactionId: salida.id, toTransactionId: entrada.id }),
    ]);
    expect(plan.outbox.map((o) => o.entity)).toEqual(['transactions', 'transactions', 'transfers']);
    expect(new Set(plan.outbox.map((o) => o.opId)).size).toBe(3);
  });

  it('rejects zero or negative amounts', () => {
    expect(() =>
      planMovement(
        { kind: 'gasto', accountId: 'efectivo', categoryId: null, amount: money(0n, 'COP'), occurredOn: '2026-12-12', description: 'x' },
        accounts,
        { now: NOW, newId: idFactory() },
      ),
    ).toThrow('El monto debe ser mayor que cero');
  });

  it('rejects a transfer to the same account', () => {
    expect(() =>
      planMovement(
        { kind: 'traslado', fromAccountId: 'ahorros', toAccountId: 'ahorros', amount: money(1n, 'COP'), occurredOn: '2026-12-12', description: 'x' },
        accounts,
        { now: NOW, newId: idFactory() },
      ),
    ).toThrow('Elige dos cuentas distintas');
  });

  it('rejects an amount in another currency than the account', () => {
    expect(() =>
      planMovement(
        { kind: 'gasto', accountId: 'efectivo', categoryId: null, amount: money(100n, 'USD'), occurredOn: '2026-12-12', description: 'x' },
        accounts,
        { now: NOW, newId: idFactory() },
      ),
    ).toThrow('La cuenta Efectivo está en COP');
  });
});

describe('balances and totals', () => {
  const newId = idFactory();
  const gasto = planMovement(
    { kind: 'gasto', accountId: 'efectivo', categoryId: 'mercado', amount: money(4_500_000n, 'COP'), occurredOn: '2026-12-12', description: 'Mercado' },
    accounts,
    { now: NOW, newId },
  );
  const ingreso = planMovement(
    { kind: 'ingreso', accountId: 'ahorros', categoryId: 'salario', amount: money(420_000_000n, 'COP'), occurredOn: '2026-12-01', description: 'Salario' },
    accounts,
    { now: NOW, newId },
  );
  const traslado = planMovement(
    { kind: 'traslado', fromAccountId: 'ahorros', toAccountId: 'efectivo', amount: money(20_000_000n, 'COP'), occurredOn: '2026-12-10', description: 'Retiro' },
    accounts,
    { now: NOW, newId },
  );
  const stored = asStored([...gasto.transactions, ...ingreso.transactions, ...traslado.transactions]);

  it('computes each balance as opening balance plus its transactions', () => {
    // Efectivo: 180.000 − 45.000 + 200.000
    expect(formatMoney(accountBalance(efectivo, stored))).toBe('$335.000');
    // Ahorros: 5.000.000 + 4.200.000 − 200.000
    expect(formatMoney(accountBalance(ahorros, stored))).toBe('$9.000.000');
  });

  it('ignores deleted transactions', () => {
    const deleted = stored.map((t) => (t.description === 'Mercado' ? { ...t, deletedAt: NOW } : t));
    expect(formatMoney(accountBalance(efectivo, deleted))).toBe('$380.000');
  });

  it('does not count a transfer as expense or income', () => {
    const totals = summarize(stored, 'COP');
    expect(formatMoney(totals.gastos)).toBe('$45.000');
    expect(formatMoney(totals.ingresos)).toBe('$4.200.000');
  });

  it('classifies transactions by kind', () => {
    expect(stored.map(movementKind)).toEqual(['gasto', 'ingreso', 'traslado', 'traslado']);
  });
});
