/** Relative times like the app's session screen (apps/mobile/src/features/sync/tiempo.ts). */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** «hace un momento», «hace 2 min», «hace 3 h», «hace 3 días». `now` comes from the server. */
export function timeAgo(iso: string, now: string): string {
    const diff = Date.parse(now) - Date.parse(iso);
    if (!Number.isFinite(diff) || diff < MINUTE) return 'hace un momento';
    if (diff < HOUR) return `hace ${Math.floor(diff / MINUTE)} min`;
    if (diff < DAY) return `hace ${Math.floor(diff / HOUR)} h`;
    const days = Math.floor(diff / DAY);
    return days === 1 ? 'hace 1 día' : `hace ${days} días`;
}
