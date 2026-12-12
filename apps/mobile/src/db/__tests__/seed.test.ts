import type { Account, Transaction } from '@/db/schema';
import { formatMoney, sumMoney } from '@/features/money/money';
import { accountBalance, planMovement, summarize } from '@/features/transactions/ledger';

import { buildSeed } from '../seed';

const NOW = '2026-12-12T15:00:00.000Z';

function seededLedger() {
  let n = 0;
  const newId = () => `id-${String(++n).padStart(4, '0')}`;
  const seed = buildSeed(newId);
  const accounts: Account[] = seed.accounts.map((a) => ({
    ...a,
    statementDay: a.statementDay ?? null,
    updatedAt: NOW,
    deletedAt: null,
    version: 1,
  }));
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const transactions = seed.movements.flatMap(
    (m) =>
      planMovement(m, byId, { now: NOW, newId }).transactions.map((t) => ({
        deletedAt: null,
        version: 1,
        note: null,
        ...t,
      })) as Transaction[],
  );
  return { accounts, transactions };
}

describe('development seed matches the mockups', () => {
  const { accounts, transactions } = seededLedger();
  const balance = (name: string) => {
    const account = accounts.find((a) => a.name === name)!;
    return formatMoney(accountBalance(account, transactions));
  };

  it('gives each account its mockup balance', () => {
    expect(balance('Ahorros')).toBe('$4.850.000');
    expect(balance('Billetera digital')).toBe('$1.320.000');
    expect(balance('Efectivo')).toBe('$180.000');
    expect(balance('Tarjeta de crédito')).toBe('−$1.240.000');
  });

  it('adds up to the mockup net worth', () => {
    const total = sumMoney(
      accounts.map((a) => accountBalance(a, transactions)),
      'COP',
    );
    expect(formatMoney(total)).toBe('$5.110.000');
  });

  it('spends $2.480.000 and earns $6.200.000 this month, transfers excluded', () => {
    const { gastos, ingresos } = summarize(transactions, 'COP');
    expect(formatMoney(gastos)).toBe('$2.480.000');
    expect(formatMoney(ingresos)).toBe('$6.200.000');
  });
});
