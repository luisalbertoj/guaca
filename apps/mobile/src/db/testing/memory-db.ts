/**
 * Test-only: an in-memory SQLite database behind the same Drizzle expo driver the app uses,
 * so repository and sync code run real SQL in jest. Backed by Node's built-in `node:sqlite`.
 * Never import this from app code.
 */
import { drizzle } from 'drizzle-orm/expo-sqlite/driver';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import type { SQLiteDatabase } from 'expo-sqlite';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';

import type { Database } from '../client';
import migrations from '../migrations/migrations';
import * as schema from '../schema';

type Params = SQLInputValue[];

function fakeStatement(stmt: StatementSync) {
  const returnsRows = stmt.columns().length > 0;
  return {
    executeSync(params: Params = []) {
      stmt.setReturnArrays(false);
      if (returnsRows) {
        const rows = stmt.all(...params);
        return { changes: 0, lastInsertRowId: 0, getAllSync: () => rows, getFirstSync: () => rows[0] ?? null };
      }
      const { changes, lastInsertRowid } = stmt.run(...params);
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid), getAllSync: () => [], getFirstSync: () => null };
    },
    executeForRawResultSync(params: Params = []) {
      stmt.setReturnArrays(true);
      const rows = returnsRows ? stmt.all(...params) : (stmt.run(...params), []);
      stmt.setReturnArrays(false);
      return { getAllSync: () => rows };
    },
  };
}

/** A fresh, migrated database. Each call is isolated. */
export async function openMemoryDatabase(): Promise<{ db: Database; raw: DatabaseSync }> {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const client = { prepareSync: (sql: string) => fakeStatement(raw.prepare(sql)) };
  const db = drizzle(client as unknown as SQLiteDatabase, { schema }) as unknown as Database;
  await migrate(db, migrations);
  return { db, raw };
}
