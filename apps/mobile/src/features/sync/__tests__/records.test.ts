import { accountPayload, categoryPayload } from '@/db/repository';
import { transactionPayload, transferPayload } from '@/features/transactions/ledger';

import { formatMinor, parseMinor } from '@/features/money/money';
import { recordToRow } from '../records';

const base = { updated_at: '2026-12-12T10:00:00.000Z', version: 3, deleted_at: null };
const withoutDeletedAt = ({ deleted_at: _d, ...rest }: Record<string, unknown>) => rest;

describe('parseMinor / formatMinor', () => {
  it('round-trips amounts beyond 2^53 exactly as strings', () => {
    for (const text of ['9007199254740993', '-9223372036854775808', '9223372036854775807', '0', '-1']) {
      expect(formatMinor(parseMinor(text))).toBe(text);
    }
  });

  it('rejects anything that is not an integer string', () => {
    for (const text of ['1.5', '1e3', '', ' 12', 'abc', '--1']) {
      expect(() => parseMinor(text)).toThrow('Monto inválido');
    }
  });
});

describe('recordToRow', () => {
  it('maps an account record and back to the same payload', () => {
    const record = { ...base, id: 'a1', name: 'Ahorros', type: 'ahorros', currency: 'COP', opening_balance_minor: '-9007199254740991', statement_day: 25 };
    const mapped = recordToRow('accounts', record);
    expect(mapped.row).toMatchObject({ id: 'a1', openingBalanceMinor: -9007199254740991, statementDay: 25, deletedAt: null, version: 3 });
    expect(JSON.parse(accountPayload(mapped.row as never))).toEqual(withoutDeletedAt(record));
  });

  it('maps a category record and back', () => {
    const record = { ...base, id: 'c1', name: 'Mercado', kind: 'gasto', parent_id: null, icon: 'shopping-cart', color: 'limon' };
    const mapped = recordToRow('categories', record);
    expect(JSON.parse(categoryPayload(mapped.row as never))).toEqual(withoutDeletedAt(record));
  });

  it('maps a transaction record and back, the amount staying a string', () => {
    const record = {
      ...base,
      id: 't1',
      account_id: 'a1',
      category_id: 'c1',
      amount_minor: '9007199254740991',
      currency: 'COP',
      occurred_on: '2026-12-12',
      description: 'Mercado',
      note: null,
      transfer_id: null,
    };
    const mapped = recordToRow('transactions', record);
    expect(mapped.row).toMatchObject({ amountMinor: 9007199254740991 });
    expect(JSON.parse(transactionPayload(mapped.row as never))).toEqual(withoutDeletedAt(record));
  });

  it('maps a transfer record and back', () => {
    const record = { ...base, id: 'x1', from_transaction_id: 't1', to_transaction_id: 't2' };
    const mapped = recordToRow('transfers', record);
    expect(JSON.parse(transferPayload(mapped.row as never))).toEqual(withoutDeletedAt(record));
  });

  it('keeps a tombstone deleted_at', () => {
    const record = { ...base, id: 'x1', from_transaction_id: 't1', to_transaction_id: 't2', deleted_at: '2026-12-12T12:00:00.000Z' };
    expect(recordToRow('transfers', record).row.deletedAt).toBe('2026-12-12T12:00:00.000Z');
  });

  it('refuses an amount beyond the local exact range instead of rounding it', () => {
    const record = { ...base, id: 't1', account_id: 'a1', category_id: null, amount_minor: '9007199254740993', currency: 'COP', occurred_on: '2026-12-12', description: 'x', note: null, transfer_id: null };
    expect(() => recordToRow('transactions', record)).toThrow(RangeError);
  });

  it('refuses a numeric amount (the contract carries strings)', () => {
    const record = { ...base, id: 't1', account_id: 'a1', category_id: null, amount_minor: 1500, currency: 'COP', occurred_on: '2026-12-12', description: 'x', note: null, transfer_id: null };
    expect(() => recordToRow('transactions', record)).toThrow('Monto inválido');
  });

  it('refuses an unknown entity or a record without id', () => {
    expect(() => recordToRow('budgets', { ...base, id: 'b1' })).toThrow();
    expect(() => recordToRow('transfers', { ...base, from_transaction_id: 't1', to_transaction_id: 't2' })).toThrow();
  });
});
