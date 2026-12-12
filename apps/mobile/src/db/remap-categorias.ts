import { and, eq, isNull, ne } from 'drizzle-orm';

import { CATEGORIAS_INICIALES } from './categorias-iniciales';
import type { Database } from './client';
import { categories, outbox, transactions } from './schema';

/**
 * S11: before default categories had fixed ids, each device created them with random ones.
 * At open, a live local category that matches a default by name + kind under another id is moved
 * to the fixed id, together with its transactions and the pending outbox rows that mention it,
 * in one transaction. Skipped when any row (tombstones included) already has the fixed id.
 * Returns how many categories moved.
 */
export function remapDefaultCategoryIds(db: Database): number {
  return db.transaction((tx) => {
    let moved = 0;
    for (const def of CATEGORIAS_INICIALES) {
      const taken = tx.select({ id: categories.id }).from(categories).where(eq(categories.id, def.id)).get();
      if (taken) continue;
      const legacy = tx
        .select({ id: categories.id })
        .from(categories)
        .where(and(eq(categories.name, def.name), eq(categories.kind, def.kind), isNull(categories.deletedAt), ne(categories.id, def.id)))
        .orderBy(categories.id)
        .get();
      if (!legacy) continue;
      const oldId = legacy.id;

      tx.update(categories).set({ id: def.id }).where(eq(categories.id, oldId)).run();
      tx.update(categories).set({ parentId: def.id }).where(eq(categories.parentId, oldId)).run();
      tx.update(transactions).set({ categoryId: def.id }).where(eq(transactions.categoryId, oldId)).run();

      for (const row of tx.select().from(outbox).all()) {
        let payload: Record<string, unknown>;
        try {
          payload = JSON.parse(row.payload) as Record<string, unknown>;
        } catch {
          continue;
        }
        let entityId = row.entityId;
        let changed = false;
        if (row.entity === 'categories' && row.entityId === oldId) {
          entityId = def.id;
          payload.id = def.id;
          changed = true;
        }
        for (const key of ['category_id', 'parent_id'] as const) {
          if (payload[key] === oldId) {
            payload[key] = def.id;
            changed = true;
          }
        }
        if (changed) {
          tx.update(outbox).set({ entityId, payload: JSON.stringify(payload) }).where(eq(outbox.opId, row.opId)).run();
        }
      }
      moved++;
    }
    return moved;
  });
}
