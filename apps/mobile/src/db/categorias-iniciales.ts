import type { Database } from './client';
import { createCategory, listCategories } from './repository';
import type { CategoryKind } from './schema';

export type CategoriaInicial = { name: string; kind: CategoryKind; icon: string; color: string };

/** Categories every new device starts with (the mockup set plus a catch-all income). */
export const CATEGORIAS_INICIALES: readonly CategoriaInicial[] = [
  { name: 'Transporte', kind: 'gasto', icon: 'car', color: 'cielo' },
  { name: 'Mercado', kind: 'gasto', icon: 'shopping-cart', color: 'limon' },
  { name: 'Restaurantes', kind: 'gasto', icon: 'fork-knife', color: 'mandarina' },
  { name: 'Servicios', kind: 'gasto', icon: 'lightning', color: 'cielo' },
  { name: 'Ocio', kind: 'gasto', icon: 'game-controller', color: 'guayaba' },
  { name: 'Vivienda', kind: 'gasto', icon: 'house', color: 'mandarina' },
  { name: 'Salario', kind: 'ingreso', icon: 'briefcase', color: 'limon' },
  { name: 'Otros ingresos', kind: 'ingreso', icon: 'tag', color: 'lulo' },
];

/** Adds the starting categories when the device has none. Returns whether it added them. */
export function ensureDefaultCategories(db: Database): boolean {
  if (listCategories(db).all().length > 0) return false;
  for (const categoria of CATEGORIAS_INICIALES) createCategory(db, categoria);
  return true;
}
