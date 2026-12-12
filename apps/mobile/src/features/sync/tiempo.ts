import { parseInstant } from '@/lib/instante';

/** Relative times and counts for the session screens (docs/pantallas.md §7). */

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;

/** «hace un momento», «hace 2 min», «hace 3 h», «hace 3 días». */
export function haceCuanto(iso: string, ahora: Date = new Date()): string {
  const diff = ahora.getTime() - parseInstant(iso);
  if (!Number.isFinite(diff) || diff < MINUTO) return 'hace un momento';
  if (diff < HORA) return `hace ${Math.floor(diff / MINUTO)} min`;
  if (diff < DIA) return `hace ${Math.floor(diff / HORA)} h`;
  const dias = Math.floor(diff / DIA);
  return dias === 1 ? 'hace 1 día' : `hace ${dias} días`;
}

const cambios = (n: number) => (n === 1 ? '1 cambio' : `${n} cambios`);

export function cambiosPorSubir(n: number): string {
  return `${cambios(n)} por subir`;
}

export function salidaBloqueada(n: number): string {
  return `Tienes ${cambios(n)} sin subir. Sincroniza antes de salir para no perderlos.`;
}
