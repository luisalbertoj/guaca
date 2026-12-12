import { asc, desc, isNull } from 'drizzle-orm';

import {
  type Account,
  type NewAccount,
  type NewCategory,
  accounts,
  categories,
  outbox,
  syncState,
  transactions,
  transfers,
} from '@/db/schema';
import { type NewMovement, planMovement } from '@/features/transactions/ledger';
import { uuidv7 } from '@/lib/uuid';

import type { Database } from './client';

/**
 * Every write goes to SQLite together with its outbox entry, in one transaction (offline-first rule).
 * Screens call these functions; none of them touches the network.
 */

type Clock = { now: () => string; newId: () => string };
const systemClock: Clock = { now: () => new Date().toISOString(), newId: uuidv7 };

export function listAccounts(db: Database) {
  return db.select().from(accounts).where(isNull(accounts.deletedAt)).orderBy(asc(accounts.name));
}

export function listCategories(db: Database) {
  return db.select().from(categories).where(isNull(categories.deletedAt)).orderBy(asc(categories.name));
}

export function listTransactions(db: Database) {
  return db
    .select()
    .from(transactions)
    .where(isNull(transactions.deletedAt))
    .orderBy(desc(transactions.occurredOn), desc(transactions.id));
}

/** Outbox payload of an account: the API's JSON (snake_case, amounts as strings). */
export function accountPayload(row: NewAccount): string {
  return JSON.stringify({
    id: row.id,
    name: row.name,
    type: row.type,
    currency: row.currency,
    opening_balance_minor: String(row.openingBalanceMinor ?? 0),
    statement_day: row.statementDay ?? null,
    updated_at: row.updatedAt,
    version: row.version ?? 1,
  });
}

export function categoryPayload(row: NewCategory): string {
  return JSON.stringify({
    id: row.id,
    name: row.name,
    kind: row.kind,
    parent_id: row.parentId ?? null,
    icon: row.icon,
    color: row.color,
    updated_at: row.updatedAt,
    version: row.version ?? 1,
  });
}

export function createAccount(
  db: Database,
  input: Omit<NewAccount, 'id' | 'updatedAt' | 'version'> & { id?: string },
  clock = systemClock,
): string {
  const now = clock.now();
  const row: NewAccount = { ...input, id: input.id ?? clock.newId(), updatedAt: now, version: 1 };
  db.transaction((tx) => {
    tx.insert(accounts).values(row).run();
    tx.insert(outbox)
      .values({ opId: clock.newId(), entity: 'accounts', entityId: row.id!, operation: 'upsert', payload: accountPayload(row), createdAt: now })
      .run();
  });
  return row.id!;
}

export function createCategory(
  db: Database,
  input: Omit<NewCategory, 'id' | 'updatedAt' | 'version'> & { id?: string },
  clock = systemClock,
): string {
  const now = clock.now();
  const row: NewCategory = { ...input, id: input.id ?? clock.newId(), updatedAt: now, version: 1 };
  db.transaction((tx) => {
    tx.insert(categories).values(row).run();
    tx.insert(outbox)
      .values({ opId: clock.newId(), entity: 'categories', entityId: row.id!, operation: 'upsert', payload: categoryPayload(row), createdAt: now })
      .run();
  });
  return row.id!;
}

/** Saves a gasto, ingreso or traslado with its outbox entries. Throws a message fit for the person on invalid input. */
export function saveMovement(db: Database, input: NewMovement, clock = systemClock): void {
  const known = new Map<string, Account>(listAccounts(db).all().map((a) => [a.id, a]));
  const plan = planMovement(input, known, { now: clock.now(), newId: clock.newId });
  db.transaction((tx) => {
    tx.insert(transactions).values(plan.transactions).run();
    if (plan.transfers.length) tx.insert(transfers).values(plan.transfers).run();
    tx.insert(outbox).values(plan.outbox).run();
  });
}

export function countOutbox(db: Database): number {
  return db.select().from(outbox).all().length;
}

/**
 * Removes every synchronized row, the outbox and the sync state from this device, in one transaction.
 * Used on logout, after the outbox is empty; the data stays in the person's account.
 */
export function wipeLocalData(db: Database): void {
  db.transaction((tx) => {
    tx.delete(transfers).run();
    tx.delete(transactions).run();
    tx.delete(categories).run();
    tx.delete(accounts).run();
    tx.delete(outbox).run();
    tx.delete(syncState).run();
  });
}
