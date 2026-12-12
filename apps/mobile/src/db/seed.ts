import { parseMoney } from '@/features/money/money';
import type { NewMovement } from '@/features/transactions/ledger';
import { uuidv7 } from '@/lib/uuid';

import type { Database } from './client';
import { createAccount, createCategory, listAccounts, saveMovement } from './repository';
import type { AccountType, CategoryKind } from './schema';

/**
 * Development data from the mockups (December 2026, COP; docs/pantallas.md).
 * Opening balances are chosen so the final balances match the Cuentas mockup:
 * Ahorros $4.850.000, Billetera digital $1.320.000, Efectivo $180.000, Tarjeta −$1.240.000
 * (net worth $5.110.000), with $2.480.000 spent and +$3.720.000 net this month.
 */

const cop = (text: string) => parseMoney(text, 'COP');
const minor = (text: string) => Number(cop(text).minor);

export type SeedAccount = {
  id: string;
  name: string;
  type: AccountType;
  currency: 'COP';
  openingBalanceMinor: number;
  statementDay?: number | null;
};
export type SeedCategory = { id: string; name: string; kind: CategoryKind; icon: string; color: string };
export type Seed = { accounts: SeedAccount[]; categories: SeedCategory[]; movements: NewMovement[] };

export function buildSeed(newId: () => string = uuidv7): Seed {
  const account = (name: string, type: AccountType, opening: number, statementDay: number | null = null): SeedAccount => ({
    id: newId(),
    name,
    type,
    currency: 'COP',
    openingBalanceMinor: opening,
    statementDay,
  });
  const ahorros = account('Ahorros', 'ahorros', minor('350.000'));
  const billetera = account('Billetera digital', 'billetera', minor('1.114.000'));
  const efectivo = account('Efectivo', 'efectivo', minor('243.000'));
  const tarjeta = account('Tarjeta de crédito', 'credito', -minor('317.000'), 25);

  const category = (name: string, kind: CategoryKind, icon: string, color: string): SeedCategory => ({
    id: newId(),
    name,
    kind,
    icon,
    color,
  });
  const transporte = category('Transporte', 'gasto', 'car', 'cielo');
  const mercado = category('Mercado', 'gasto', 'shopping-cart', 'limon');
  const restaurantes = category('Restaurantes', 'gasto', 'fork-knife', 'mandarina');
  const servicios = category('Servicios', 'gasto', 'lightning', 'cielo');
  const ocio = category('Ocio', 'gasto', 'game-controller', 'guayaba');
  const vivienda = category('Vivienda', 'gasto', 'house', 'mandarina');
  const salario = category('Salario', 'ingreso', 'briefcase', 'limon');

  const gasto = (accountId: string, categoryId: string, amount: string, occurredOn: string, description: string): NewMovement => ({
    kind: 'gasto',
    accountId,
    categoryId,
    amount: cop(amount),
    occurredOn,
    description,
  });

  return {
    accounts: [ahorros, billetera, efectivo, tarjeta],
    categories: [transporte, mercado, restaurantes, servicios, ocio, vivienda, salario],
    movements: [
      { kind: 'ingreso', accountId: ahorros.id, categoryId: salario.id, amount: cop('6.200.000'), occurredOn: '2026-12-01', description: 'Salario' },
      gasto(ahorros.id, vivienda.id, '1.200.000', '2026-12-02', 'Arriendo'),
      { kind: 'traslado', fromAccountId: ahorros.id, toAccountId: billetera.id, amount: cop('500.000'), occurredOn: '2026-12-03', description: 'Para gastos del mes' },
      gasto(tarjeta.id, mercado.id, '480.000', '2026-12-04', 'Mercado del mes'),
      gasto(billetera.id, servicios.id, '51.000', '2026-12-07', 'Plan de celular'),
      gasto(tarjeta.id, transporte.id, '198.000', '2026-12-08', 'Gasolina'),
      gasto(tarjeta.id, restaurantes.id, '245.000', '2026-12-09', 'Cena de cumpleaños'),
      { kind: 'traslado', fromAccountId: billetera.id, toAccountId: efectivo.id, amount: cop('100.000'), occurredOn: '2026-12-10', description: 'Retiro en cajero' },
      gasto(efectivo.id, mercado.id, '131.000', '2026-12-10', 'Fruver'),
      gasto(billetera.id, restaurantes.id, '143.000', '2026-12-11', 'Almuerzos de la semana'),
      gasto(efectivo.id, transporte.id, '32.000', '2026-12-12', 'Taxi'),
    ],
  };
}

/** Loads the mockup data into an empty database. Development builds only. */
export function seedDevelopmentData(db: Database): boolean {
  if (listAccounts(db).all().length > 0) return false;
  const seed = buildSeed();
  for (const account of seed.accounts) createAccount(db, account);
  for (const category of seed.categories) createCategory(db, category);
  for (const movement of seed.movements) saveMovement(db, movement);
  return true;
}
