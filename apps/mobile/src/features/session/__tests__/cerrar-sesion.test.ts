import { CATEGORIAS_INICIALES } from '@/db/categorias-iniciales';
import { countOutbox, createAccount, listAccounts, listCategories } from '@/db/repository';
import { outbox, syncState } from '@/db/schema';
import { openMemoryDatabase } from '@/db/testing/memory-db';

import { cerrarSesion } from '../cerrar-sesion';

// The jest mock of expo-crypto returns zeros; real randomness keeps generated ids unique.
jest.mock('expo-crypto', () => ({
  getRandomValues: (array: Uint8Array<ArrayBuffer>) => jest.requireActual<typeof import('node:crypto')>('node:crypto').getRandomValues(array),
}));

function deps(over: Partial<Parameters<typeof cerrarSesion>[1]> = {}) {
  return {
    pausar: jest.fn(async () => jest.fn()),
    revocar: jest.fn(async () => {}),
    olvidar: jest.fn(async () => {}),
    ...over,
  };
}

describe('cerrarSesion (S12)', () => {
  it('refuses while changes wait to upload and touches nothing', async () => {
    const { db } = await openMemoryDatabase();
    createAccount(db, { name: 'Ahorros', type: 'ahorros', currency: 'COP' });
    const d = deps();

    const result = await cerrarSesion(db, d);

    expect(result).toEqual({ ok: false, pendientes: 1, mensaje: 'Tienes 1 cambio sin subir. Sincroniza antes de salir para no perderlos.' });
    expect(d.revocar).not.toHaveBeenCalled();
    expect(d.olvidar).not.toHaveBeenCalled();
    expect(listAccounts(db).all()).toHaveLength(1);
  });

  it('revokes, wipes this device back to the default categories and forgets the session', async () => {
    const { db } = await openMemoryDatabase();
    createAccount(db, { name: 'Ahorros', type: 'ahorros', currency: 'COP' });
    db.delete(outbox).run();
    db.insert(syncState).values({ key: 'cursor:7', value: '42' }).run();
    const resume = jest.fn();
    const d = deps({ pausar: jest.fn(async () => resume) });

    const result = await cerrarSesion(db, d);

    expect(result).toEqual({ ok: true });
    expect(d.revocar).toHaveBeenCalled();
    expect(d.olvidar).toHaveBeenCalled();
    expect(resume).toHaveBeenCalled();
    expect(listAccounts(db).all()).toHaveLength(0);
    expect(db.select().from(syncState).all()).toHaveLength(0);
    expect(listCategories(db).all().map((c) => c.id).sort()).toEqual(CATEGORIAS_INICIALES.map((c) => c.id).sort());
    expect(countOutbox(db)).toBe(CATEGORIAS_INICIALES.length);
  });

  it('still signs out locally when the server cannot be reached', async () => {
    const { db } = await openMemoryDatabase();
    const d = deps({ revocar: jest.fn(async () => Promise.reject(new Error('offline'))) });
    await expect(cerrarSesion(db, d)).resolves.toEqual({ ok: true });
    expect(d.olvidar).toHaveBeenCalled();
  });
});
