import { countOutbox, createAccount, listAccounts } from '../repository';
import { openMemoryDatabase } from '../testing/memory-db';

describe('in-memory test database', () => {
  it('runs the real migrations and the repository', async () => {
    const { db } = await openMemoryDatabase();
    createAccount(db, { name: 'Ahorros', type: 'ahorros', currency: 'COP', openingBalanceMinor: 100 });
    expect(listAccounts(db).all().map((a) => a.name)).toEqual(['Ahorros']);
    expect(countOutbox(db)).toBe(1);
  });
});
