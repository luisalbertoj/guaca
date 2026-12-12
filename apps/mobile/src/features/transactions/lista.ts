import type { Account, Category, Transaction } from '@/db/schema';
import { type CurrencyCode, absMoney, addMoney, formatMoney, zero } from '@/features/money/money';

import { type MovementKind, movementKind, transactionAmount } from './ledger';

/** One row of the movements list, ready to render. */
export type Fila = {
  id: string;
  fecha: string;
  tipo: MovementKind;
  titulo: string;
  detalle: string;
  monto: string;
  /** Signed amount for day totals; transfers count as zero. */
  neto: Transaction;
  categoria: Category | null;
  texto: string;
};

export type Filtro = 'todos' | MovementKind;

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function partes(fecha: string): [number, number, number] {
  const [y, m, d] = fecha.split('-').map(Number);
  return [y, m, d];
}

/** Calendar date in UTC, so the weekday never shifts with the device's time zone. */
function diaSemana(fecha: string): number {
  const [y, m, d] = partes(fecha);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function diasEntre(desde: string, hasta: string): number {
  const [y1, m1, d1] = partes(desde);
  const [y2, m2, d2] = partes(hasta);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

/** Today in the device's local calendar, `YYYY-MM-DD`. */
export function hoyLocal(now = new Date()): string {
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}

/** «Hoy · 12 dic», «Ayer · 11 dic», «Jue · 10 dic». */
export function etiquetaDia(fecha: string, hoy: string): string {
  const [, m, d] = partes(fecha);
  const corta = `${d} ${MESES[m - 1]}`;
  const distancia = diasEntre(fecha, hoy);
  if (distancia === 0) return `Hoy · ${corta}`;
  if (distancia === 1) return `Ayer · ${corta}`;
  return `${DIAS[diaSemana(fecha)]} · ${corta}`;
}

/** Turns stored transactions into list rows. A transfer appears once, from its outgoing side. */
export function filas(movimientos: readonly Transaction[], cuentas: readonly Account[], categorias: readonly Category[]): Fila[] {
  const cuenta = new Map(cuentas.map((c) => [c.id, c.name]));
  const categoria = new Map(categorias.map((c) => [c.id, c]));
  const entradas = new Map(
    movimientos.filter((t) => t.transferId && t.amountMinor > 0).map((t) => [t.transferId!, t]),
  );

  const resultado: Fila[] = [];
  for (const t of movimientos) {
    if (t.deletedAt) continue;
    const tipo = movementKind(t);
    const nombreCuenta = cuenta.get(t.accountId) ?? 'Cuenta borrada';
    const monto = transactionAmount(t);

    if (tipo === 'traslado') {
      if (t.amountMinor > 0) continue;
      const destino = entradas.get(t.transferId!);
      const detalle = destino ? `${nombreCuenta} → ${cuenta.get(destino.accountId) ?? 'Cuenta borrada'}` : nombreCuenta;
      resultado.push({
        id: t.id,
        fecha: t.occurredOn,
        tipo,
        titulo: t.description,
        detalle,
        monto: formatMoney(absMoney(monto)),
        neto: t,
        categoria: null,
        texto: `${t.description} ${detalle} ${t.note ?? ''}`.toLowerCase(),
      });
      continue;
    }

    const cat = t.categoryId ? (categoria.get(t.categoryId) ?? null) : null;
    const detalle = `${cat?.name ?? 'Sin categoría'} · ${nombreCuenta}`;
    resultado.push({
      id: t.id,
      fecha: t.occurredOn,
      tipo,
      titulo: t.description,
      detalle,
      monto: formatMoney(monto, { plus: true }),
      neto: t,
      categoria: cat,
      texto: `${t.description} ${detalle} ${t.note ?? ''}`.toLowerCase(),
    });
  }
  return resultado;
}

export function filtrar(lista: readonly Fila[], filtro: Filtro, busqueda: string): Fila[] {
  const q = busqueda.trim().toLowerCase();
  return lista.filter((f) => (filtro === 'todos' || f.tipo === filtro) && (!q || f.texto.includes(q)));
}

export type Grupo = { fecha: string; titulo: string; total: string; filas: Fila[] };

/** Groups rows by day, newest first. The day total adds incomes and expenses; transfers are left out. */
export function agruparPorDia(lista: readonly Fila[], hoy: string, moneda: CurrencyCode = 'COP'): Grupo[] {
  const porFecha = new Map<string, Fila[]>();
  for (const f of lista) porFecha.set(f.fecha, [...(porFecha.get(f.fecha) ?? []), f]);
  return [...porFecha.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([fecha, items]) => {
      const total = items
        .filter((f) => f.tipo !== 'traslado' && f.neto.currency === moneda)
        .reduce((suma, f) => addMoney(suma, transactionAmount(f.neto)), zero(moneda));
      return { fecha, titulo: etiquetaDia(fecha, hoy), total: formatMoney(total, { plus: true }), filas: items };
    });
}
