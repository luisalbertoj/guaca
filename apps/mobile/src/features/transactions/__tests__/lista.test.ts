import type { Account, Category, Transaction } from '@/db/schema';

import { agruparPorDia, etiquetaDia, filtrar, filas } from '../lista';

const NOW = '2026-12-12T15:00:00.000Z';
const base = { updatedAt: NOW, deletedAt: null, version: 1 };

const cuentas: Account[] = [
  { ...base, id: 'a', name: 'Ahorros', type: 'ahorros', currency: 'COP', openingBalanceMinor: 0, statementDay: null },
  { ...base, id: 'b', name: 'Billetera digital', type: 'billetera', currency: 'COP', openingBalanceMinor: 0, statementDay: null },
];
const categorias: Category[] = [
  { ...base, id: 'm', name: 'Mercado', kind: 'gasto', parentId: null, icon: 'shopping-cart', color: 'limon' },
  { ...base, id: 's', name: 'Salario', kind: 'ingreso', parentId: null, icon: 'briefcase', color: 'limon' },
];

function tx(t: Partial<Transaction> & Pick<Transaction, 'id' | 'accountId' | 'amountMinor' | 'occurredOn' | 'description'>): Transaction {
  return { ...base, categoryId: null, currency: 'COP', note: null, transferId: null, ...t };
}

const movimientos: Transaction[] = [
  tx({ id: '6', accountId: 'a', categoryId: 'm', amountMinor: -4_500_000, occurredOn: '2026-12-12', description: 'Fruver' }),
  tx({ id: '5', accountId: 'a', categoryId: 's', amountMinor: 100_000_000, occurredOn: '2026-12-12', description: 'Prima' }),
  tx({ id: '4', accountId: 'b', amountMinor: 50_000_000, occurredOn: '2026-12-10', description: 'Para gastos', transferId: 't' }),
  tx({ id: '3', accountId: 'a', amountMinor: -50_000_000, occurredOn: '2026-12-10', description: 'Para gastos', transferId: 't' }),
];

describe('etiquetaDia', () => {
  it('names today and other days the way the mockups do', () => {
    expect(etiquetaDia('2026-12-12', '2026-12-12')).toBe('Hoy · 12 dic');
    expect(etiquetaDia('2026-12-11', '2026-12-12')).toBe('Ayer · 11 dic');
    expect(etiquetaDia('2026-12-10', '2026-12-12')).toBe('Jue · 10 dic');
    expect(etiquetaDia('2026-01-05', '2026-12-12')).toBe('Lun · 5 ene');
  });
});

describe('filas', () => {
  const rows = filas(movimientos, cuentas, categorias);

  it('shows a transfer once, as «origin → destination», with no sign', () => {
    const traslados = rows.filter((r) => r.tipo === 'traslado');
    expect(traslados).toHaveLength(1);
    expect(traslados[0]).toMatchObject({ detalle: 'Ahorros → Billetera digital', monto: '$500.000' });
  });

  it('signs expenses with «−» and incomes with «+», with category and account', () => {
    expect(rows.find((r) => r.id === '6')).toMatchObject({ tipo: 'gasto', monto: '−$45.000', detalle: 'Mercado · Ahorros' });
    expect(rows.find((r) => r.id === '5')).toMatchObject({ tipo: 'ingreso', monto: '+$1.000.000', detalle: 'Salario · Ahorros' });
  });
});

describe('filtrar and agruparPorDia', () => {
  const rows = filas(movimientos, cuentas, categorias);

  it('filters by kind and by text', () => {
    expect(filtrar(rows, 'gasto', '').map((r) => r.id)).toEqual(['6']);
    expect(filtrar(rows, 'traslado', '').map((r) => r.id)).toEqual(['3']);
    expect(filtrar(rows, 'todos', 'merc').map((r) => r.id)).toEqual(['6']);
    expect(filtrar(rows, 'todos', 'billetera').map((r) => r.id)).toEqual(['3']);
  });

  it('groups by day, newest first, with the day total leaving transfers out', () => {
    const grupos = agruparPorDia(rows, '2026-12-12');
    expect(grupos.map((g) => g.titulo)).toEqual(['Hoy · 12 dic', 'Jue · 10 dic']);
    expect(grupos[0].total).toBe('+$955.000');
    expect(grupos[1].total).toBe('$0');
  });
});
