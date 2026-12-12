import type { Account, NewOutboxEntry, NewTransaction, NewTransfer, Transaction } from '@/db/schema';
import {
  type CurrencyCode,
  type Money,
  addMoney,
  fromMinor,
  negateMoney,
  toMinorNumber,
  zero,
} from '@/features/money/money';

/**
 * Pure rules for movements: what rows a new movement writes, how balances and totals are derived.
 * No SQLite here, so every rule is testable on its own.
 */

export type MovementKind = 'gasto' | 'ingreso' | 'traslado';

type Common = {
  /** Always positive; the kind decides the sign. */
  amount: Money;
  /** Local calendar date, `YYYY-MM-DD`. */
  occurredOn: string;
  description: string;
  note?: string | null;
};

export type NewMovement =
  | (Common & { kind: 'gasto' | 'ingreso'; accountId: string; categoryId: string | null })
  | (Common & { kind: 'traslado'; fromAccountId: string; toAccountId: string });

export type MovementPlan = {
  transactions: (NewTransaction & { id: string })[];
  transfers: (NewTransfer & { id: string })[];
  outbox: (NewOutboxEntry & { payload: string })[];
};

export type PlanContext = { now: string; newId: () => string };

function requireAccount(accounts: ReadonlyMap<string, Account>, id: string, currency: CurrencyCode): Account {
  const account = accounts.get(id);
  if (!account || account.deletedAt) throw new Error('Esa cuenta ya no existe');
  if (account.currency !== currency) {
    throw new Error(`La cuenta ${account.name} está en ${account.currency}`);
  }
  return account;
}

/** Outbox payloads follow the API's JSON: snake_case and amounts as strings. */
export function transactionPayload(row: NewTransaction): string {
  return JSON.stringify({
    id: row.id,
    account_id: row.accountId,
    category_id: row.categoryId ?? null,
    amount_minor: String(row.amountMinor),
    currency: row.currency,
    occurred_on: row.occurredOn,
    description: row.description,
    note: row.note ?? null,
    transfer_id: row.transferId ?? null,
    updated_at: row.updatedAt,
    version: row.version ?? 1,
  });
}

export function transferPayload(row: NewTransfer): string {
  return JSON.stringify({
    id: row.id,
    from_transaction_id: row.fromTransactionId,
    to_transaction_id: row.toTransactionId,
    updated_at: row.updatedAt,
    version: row.version ?? 1,
  });
}

/** The rows one movement writes. The caller stores all of them in a single SQLite transaction. */
export function planMovement(
  input: NewMovement,
  accounts: ReadonlyMap<string, Account>,
  { now, newId }: PlanContext,
): MovementPlan {
  if (input.amount.minor <= 0n) throw new Error('El monto debe ser mayor que cero');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.occurredOn)) throw new Error('Elige una fecha válida');
  const description = input.description.trim();
  if (!description) throw new Error('Escribe una descripción');

  const base = {
    currency: input.amount.currency,
    occurredOn: input.occurredOn,
    description,
    note: input.note?.trim() || null,
    updatedAt: now,
    version: 1,
  };

  if (input.kind === 'traslado') {
    if (input.fromAccountId === input.toAccountId) throw new Error('Elige dos cuentas distintas');
    requireAccount(accounts, input.fromAccountId, input.amount.currency);
    requireAccount(accounts, input.toAccountId, input.amount.currency);

    const salidaId = newId();
    const entradaId = newId();
    const transferId = newId();
    const transactions = [
      { ...base, id: salidaId, accountId: input.fromAccountId, categoryId: null, transferId, amountMinor: toMinorNumber(negateMoney(input.amount)) },
      { ...base, id: entradaId, accountId: input.toAccountId, categoryId: null, transferId, amountMinor: toMinorNumber(input.amount) },
    ];
    const transfer = { id: transferId, fromTransactionId: salidaId, toTransactionId: entradaId, updatedAt: now, version: 1 };
    return {
      transactions,
      transfers: [transfer],
      outbox: [
        ...transactions.map((t) => ({ opId: newId(), entity: 'transactions', entityId: t.id, operation: 'upsert' as const, payload: transactionPayload(t), createdAt: now })),
        { opId: newId(), entity: 'transfers', entityId: transferId, operation: 'upsert' as const, payload: transferPayload(transfer), createdAt: now },
      ],
    };
  }

  requireAccount(accounts, input.accountId, input.amount.currency);
  const signed = input.kind === 'gasto' ? negateMoney(input.amount) : input.amount;
  const transaction = {
    ...base,
    id: newId(),
    accountId: input.accountId,
    categoryId: input.categoryId,
    transferId: null,
    amountMinor: toMinorNumber(signed),
  };
  return {
    transactions: [transaction],
    transfers: [],
    outbox: [
      { opId: newId(), entity: 'transactions', entityId: transaction.id, operation: 'upsert', payload: transactionPayload(transaction), createdAt: now },
    ],
  };
}

export function movementKind(transaction: Pick<Transaction, 'transferId' | 'amountMinor'>): MovementKind {
  if (transaction.transferId) return 'traslado';
  return transaction.amountMinor > 0 ? 'ingreso' : 'gasto';
}

export function transactionAmount(transaction: Pick<Transaction, 'amountMinor' | 'currency'>): Money {
  return fromMinor(transaction.amountMinor, transaction.currency);
}

/** The balance is never stored: opening balance plus every live transaction of the account. */
export function accountBalance(account: Account, transactions: readonly Transaction[]): Money {
  return transactions
    .filter((t) => t.accountId === account.id && !t.deletedAt)
    .reduce((total, t) => addMoney(total, transactionAmount(t)), fromMinor(account.openingBalanceMinor, account.currency));
}

/** Expense and income totals. Transfers move money between your own accounts, so they count as neither. */
export function summarize(transactions: readonly Transaction[], currency: CurrencyCode) {
  let gastos = zero(currency);
  let ingresos = zero(currency);
  for (const t of transactions) {
    if (t.deletedAt || t.currency !== currency) continue;
    const kind = movementKind(t);
    if (kind === 'gasto') gastos = addMoney(gastos, negateMoney(transactionAmount(t)));
    if (kind === 'ingreso') ingresos = addMoney(ingresos, transactionAmount(t));
  }
  return { gastos, ingresos };
}
