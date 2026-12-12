import { parseInstant } from '@/lib/instante';

/**
 * Conflict rule (S8), the same one the server applies: last write wins by `version`, then `updated_at`;
 * a delete wins over an edit. Pure, so every branch is tested on its own.
 */

export type RowVersion = { version: number; updatedAt: string; deletedAt: string | null };

export type Decision = { action: 'apply'; version: number } | { action: 'ignore' } | { action: 'stale' };

function isLater(a: string, b: string): boolean {
  const ta = parseInstant(a);
  const tb = parseInstant(b);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return a > b;
  return ta > tb;
}

export function decide(stored: RowVersion | null, incoming: RowVersion): Decision {
  if (!stored) return { action: 'apply', version: incoming.version };
  // A deleted row stays deleted: upserts are ignored and a second delete is a no-op.
  if (stored.deletedAt) return { action: 'ignore' };
  if (incoming.deletedAt) return { action: 'apply', version: Math.max(stored.version, incoming.version) };
  if (incoming.version > stored.version) return { action: 'apply', version: incoming.version };
  if (incoming.version === stored.version && isLater(incoming.updatedAt, stored.updatedAt)) {
    return { action: 'apply', version: incoming.version };
  }
  return { action: 'stale' };
}
