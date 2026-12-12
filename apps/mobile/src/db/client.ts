import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync } from 'expo-sqlite';

import * as schema from './schema';

export const DATABASE_NAME = 'guaca.db';

/**
 * Opens the single on-device database. Every screen reads and writes here; none waits for the network.
 * On web, expo-sqlite runs in a worker that must finish loading before Drizzle's synchronous calls,
 * so the database is opened once with the async API before anything uses it.
 */
export async function openLocalDatabase() {
  const sqlite = await openDatabaseAsync(DATABASE_NAME, { enableChangeListener: true });
  await sqlite.execAsync('PRAGMA foreign_keys = ON;');
  return drizzle(sqlite, { schema });
}

export type Database = Awaited<ReturnType<typeof openLocalDatabase>>;
