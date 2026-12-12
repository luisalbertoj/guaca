import { eq } from 'drizzle-orm';

import { CATEGORIAS_INICIALES, ensureDefaultCategories } from '../categorias-iniciales';
import { remapDefaultCategoryIds } from '../remap-categorias';
import { createAccount, createCategory, saveMovement } from '../repository';
import { categories, outbox, transactions } from '../schema';
import { openMemoryDatabase } from '../testing/memory-db';

// The jest mock of expo-crypto returns zeros; real randomness keeps generated ids unique.
jest.mock('expo-crypto', () => ({
  getRandomValues: (array: Uint8Array<ArrayBuffer>) => jest.requireActual<typeof import('node:crypto')>('node:crypto').getRandomValues(array),
}));

const mercado = CATEGORIAS_INICIALES.find((c) => c.name === 'Mercado')!;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('fixed default category ids (S11)', () => {
  it('gives every default a constant, unique, valid UUID', () => {
    const ids = CATEGORIAS_INICIALES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(UUID);
  });

  it('creates the defaults with their fixed ids', async () => {
    const { db } = await openMemoryDatabase();
    ensureDefaultCategories(db);
    expect(db.select().from(categories).all().map((c) => c.id).sort()).toEqual(CATEGORIAS_INICIALES.map((c) => c.id).sort());
  });
});

describe('remapDefaultCategoryIds', () => {
  async function legacyDevice() {
    const { db } = await openMemoryDatabase();
    const oldId = createCategory(db, { name: 'Mercado', kind: 'gasto', icon: 'shopping-cart', color: 'limon', id: 'old-mercado' });
    const accountId = createAccount(db, { name: 'Ahorros', type: 'ahorros', currency: 'COP' });
    saveMovement(db, { kind: 'gasto', accountId, categoryId: oldId, amount: { minor: 4800000n, currency: 'COP' }, occurredOn: '2026-12-04', description: 'Mercado del mes' });
    return { db, oldId };
  }

  it('rewrites the category, its transactions and the pending outbox rows to the fixed id', async () => {
    const { db } = await legacyDevice();

    expect(remapDefaultCategoryIds(db)).toBe(1);

    expect(db.select().from(categories).where(eq(categories.name, 'Mercado')).all().map((c) => c.id)).toEqual([mercado.id]);
    expect(db.select().from(transactions).all().map((t) => t.categoryId)).toEqual([mercado.id]);
    const rows = db.select().from(outbox).all();
    const categoryOp = rows.find((r) => r.entity === 'categories')!;
    expect(categoryOp.entityId).toBe(mercado.id);
    expect(JSON.parse(categoryOp.payload).id).toBe(mercado.id);
    const transactionOp = rows.find((r) => r.entity === 'transactions')!;
    expect(JSON.parse(transactionOp.payload).category_id).toBe(mercado.id);
    expect(JSON.stringify(rows)).not.toContain('old-mercado');
  });

  it('does nothing when a row with the fixed id already exists, even a deleted one', async () => {
    const { db } = await legacyDevice();
    db.insert(categories)
      .values({ id: mercado.id, name: 'Mercado', kind: 'gasto', icon: 'x', color: 'limon', updatedAt: 'T', deletedAt: 'T', version: 2 })
      .run();

    expect(remapDefaultCategoryIds(db)).toBe(0);
    expect(db.select().from(transactions).all().map((t) => t.categoryId)).toEqual(['old-mercado']);
  });

  it('ignores categories that only share the name, or are deleted', async () => {
    const { db } = await openMemoryDatabase();
    createCategory(db, { name: 'Mercado', kind: 'ingreso', icon: 'tag', color: 'limon', id: 'other-kind' });
    db.insert(categories)
      .values({ id: 'deleted', name: 'Transporte', kind: 'gasto', icon: 'car', color: 'cielo', updatedAt: 'T', deletedAt: 'T', version: 1 })
      .run();
    expect(remapDefaultCategoryIds(db)).toBe(0);
  });

  it('is idempotent', async () => {
    const { db } = await legacyDevice();
    remapDefaultCategoryIds(db);
    expect(remapDefaultCategoryIds(db)).toBe(0);
  });
});
