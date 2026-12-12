import * as SQLite from 'expo-sqlite';

/** Opens the on-device database and reports the SQLite version, proving local storage works. */
export async function checkLocalDatabase(): Promise<string> {
  const db = await SQLite.openDatabaseAsync('guaca.db');
  const row = await db.getFirstAsync<{ version: string }>('select sqlite_version() as version');
  if (!row) {
    throw new Error('La base local no respondió');
  }
  return row.version;
}
