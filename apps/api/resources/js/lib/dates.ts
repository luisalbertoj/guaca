/**
 * Date labels like the app (apps/mobile/src/features/transactions/lista.ts). Dates are calendar
 * dates (`YYYY-MM-DD`) and `today` comes from the server, so the server and the browser render
 * the same text.
 */
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTH_NAMES = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
];
const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function parts(date: string): [number, number, number] {
    const [y, m, d] = date.split('-').map(Number);
    return [y, m, d];
}

function utc(date: string): number {
    const [y, m, d] = parts(date);
    return Date.UTC(y, m - 1, d);
}

/** «Hoy · 12 dic», «Ayer · 11 dic», «Jue · 10 dic». */
export function dayLabel(date: string, today: string): string {
    const [, m, d] = parts(date);
    const short = `${d} ${MONTHS[m - 1]}`;
    const distance = Math.round((utc(today) - utc(date)) / 86_400_000);
    if (distance === 0) return `Hoy · ${short}`;
    if (distance === 1) return `Ayer · ${short}`;
    return `${DAYS[new Date(utc(date)).getUTCDay()]} · ${short}`;
}

/** «Diciembre · 2026». */
export function monthTitle(today: string): string {
    const [y, m] = parts(today);
    return `${MONTH_NAMES[m - 1]} · ${y}`;
}
