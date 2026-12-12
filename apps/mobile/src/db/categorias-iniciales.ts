import type { Database } from './client';
import { createCategory, listCategories } from './repository';
import type { CategoryKind } from './schema';

export type CategoriaInicial = { id: string; name: string; kind: CategoryKind; icon: string; color: string };

/**
 * Categories every new device starts with (the mockup set plus a catch-all income).
 * Their ids are fixed and the same on every device (S11), so two synced devices end up with one
 * «Mercado», not two. Never change an id: it is shared with the server and the other devices.
 */
export const CATEGORIAS_INICIALES: readonly CategoriaInicial[] = [
  { id: '0193c0de-0000-7000-8000-000000000001', name: 'Transporte', kind: 'gasto', icon: 'car', color: 'cielo' },
  { id: '0193c0de-0000-7000-8000-000000000002', name: 'Mercado', kind: 'gasto', icon: 'shopping-cart', color: 'limon' },
  { id: '0193c0de-0000-7000-8000-000000000003', name: 'Restaurantes', kind: 'gasto', icon: 'fork-knife', color: 'mandarina' },
  { id: '0193c0de-0000-7000-8000-000000000004', name: 'Servicios', kind: 'gasto', icon: 'lightning', color: 'cielo' },
  { id: '0193c0de-0000-7000-8000-000000000005', name: 'Ocio', kind: 'gasto', icon: 'game-controller', color: 'guayaba' },
  { id: '0193c0de-0000-7000-8000-000000000006', name: 'Vivienda', kind: 'gasto', icon: 'house', color: 'mandarina' },
  { id: '0193c0de-0000-7000-8000-000000000007', name: 'Salario', kind: 'ingreso', icon: 'briefcase', color: 'limon' },
  { id: '0193c0de-0000-7000-8000-000000000008', name: 'Otros ingresos', kind: 'ingreso', icon: 'tag', color: 'lulo' },
];

/** Adds the starting categories, with their fixed ids, when the device has none. Returns whether it added them. */
export function ensureDefaultCategories(db: Database): boolean {
  if (listCategories(db).all().length > 0) return false;
  for (const categoria of CATEGORIAS_INICIALES) createCategory(db, categoria);
  return true;
}
