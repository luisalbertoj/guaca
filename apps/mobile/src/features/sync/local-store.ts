import { asc, eq, inArray, sql } from 'drizzle-orm';

import type { Database } from '@/db/client';
import { accounts, categories, outbox, syncState, transactions, transfers } from '@/db/schema';

import type { RowVersion } from './conflict';
import type { MappedRow } from './records';

/** SQLite side of the sync engine. Rows written here never get outbox entries: they come from the server. */

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Executor = Database | Tx;

export function readOutbox(db: Database) {
  // A movement writes several rows with the same created_at: insertion order breaks the tie.
  return db.select().from(outbox).orderBy(asc(outbox.createdAt), sql`rowid`).all();
}

export function deleteOutbox(db: Database, opIds: readonly string[]): void {
  if (opIds.length) db.delete(outbox).where(inArray(outbox.opId, [...opIds])).run();
}

export function readState(db: Executor, key: string): string | null {
  return db.select().from(syncState).where(eq(syncState.key, key)).get()?.value ?? null;
}

export function writeState(db: Executor, key: string, value: string): void {
  db.insert(syncState).values({ key, value }).onConflictDoUpdate({ target: syncState.key, set: { value } }).run();
}

const TABLES = { accounts, categories, transactions, transfers } as const;

export function storedVersion(db: Executor, entity: MappedRow['entity'], id: string): RowVersion | null {
  const table = TABLES[entity];
  const row = db
    .select({ version: table.version, updatedAt: table.updatedAt, deletedAt: table.deletedAt })
    .from(table)
    .where(eq(table.id, id))
    .get();
  return row ?? null;
}

/** Inserts or replaces the whole row. */
export function writeRow(db: Executor, mapped: MappedRow): void {
  switch (mapped.entity) {
    case 'accounts':
      db.insert(accounts).values(mapped.row).onConflictDoUpdate({ target: accounts.id, set: mapped.row }).run();
      return;
    case 'categories':
      db.insert(categories).values(mapped.row).onConflictDoUpdate({ target: categories.id, set: mapped.row }).run();
      return;
    case 'transactions':
      db.insert(transactions).values(mapped.row).onConflictDoUpdate({ target: transactions.id, set: mapped.row }).run();
      return;
    case 'transfers':
      db.insert(transfers).values(mapped.row).onConflictDoUpdate({ target: transfers.id, set: mapped.row }).run();
      return;
  }
}
