import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Columns every synchronizable table carries (CLAUDE.md, hard rule 4).
 * `id` is a client-generated UUID v7; timestamps are ISO 8601 strings in UTC.
 */
const syncColumns = {
  id: text('id').primaryKey(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  version: integer('version').notNull().default(1),
};

export const accountTypes = ['ahorros', 'billetera', 'efectivo', 'credito'] as const;
export type AccountType = (typeof accountTypes)[number];

export const categoryKinds = ['gasto', 'ingreso'] as const;
export type CategoryKind = (typeof categoryKinds)[number];

/** Money columns hold integers in the currency's minor unit; the balance is never stored. */
export const accounts = sqliteTable('accounts', {
  ...syncColumns,
  name: text('name').notNull(),
  type: text('type', { enum: accountTypes }).notNull(),
  currency: text('currency').notNull(),
  openingBalanceMinor: integer('opening_balance_minor').notNull().default(0),
  statementDay: integer('statement_day'),
});

export const categories = sqliteTable('categories', {
  ...syncColumns,
  name: text('name').notNull(),
  kind: text('kind', { enum: categoryKinds }).notNull(),
  parentId: text('parent_id'),
  icon: text('icon').notNull(),
  color: text('color').notNull(),
});

/** `amount_minor` is signed: negative leaves the account, positive enters it. */
export const transactions = sqliteTable(
  'transactions',
  {
    ...syncColumns,
    accountId: text('account_id').notNull(),
    categoryId: text('category_id'),
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull(),
    occurredOn: text('occurred_on').notNull(),
    description: text('description').notNull(),
    note: text('note'),
    transferId: text('transfer_id'),
  },
  (table) => [
    index('transactions_account_idx').on(table.accountId),
    index('transactions_occurred_on_idx').on(table.occurredOn),
  ],
);

/** A transfer is two linked transactions; it is neither an expense nor an income. */
export const transfers = sqliteTable('transfers', {
  ...syncColumns,
  fromTransactionId: text('from_transaction_id').notNull(),
  toTransactionId: text('to_transaction_id').notNull(),
});

export const outboxOperations = ['upsert', 'delete'] as const;
export type OutboxOperation = (typeof outboxOperations)[number];

/** Local changes waiting to be pushed; written in the same SQLite transaction as the change. */
export const outbox = sqliteTable('outbox', {
  opId: text('op_id').primaryKey(),
  entity: text('entity').notNull(),
  entityId: text('entity_id').notNull(),
  operation: text('operation', { enum: outboxOperations }).notNull(),
  payload: text('payload').notNull(),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});

/**
 * Local key-value state of the sync engine (pull cursor, last successful sync).
 * Not synchronized; wiped on logout.
 */
export const syncState = sqliteTable('sync_state', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
export type Transfer = typeof transfers.$inferSelect;
export type NewTransfer = typeof transfers.$inferInsert;
export type NewOutboxEntry = typeof outbox.$inferInsert;
