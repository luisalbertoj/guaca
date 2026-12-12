import type { Database } from '@/db/client';
import { toIsoInstant } from '@/lib/instante';

import type { SyncApi } from './api';
import { MAX_PULL_LIMIT, MAX_PUSH_OPS, type PullChange, type PushOp, type ServerId } from './contract';
import { decide } from './conflict';
import { deleteOutbox, readOutbox, readState, storedVersion, writeRow, writeState } from './local-store';
import { recordToRow } from './records';

export type { SyncApi } from './api';

/**
 * The sync engine (S10): push the outbox, then pull and apply with the conflict rule.
 * Errors from the API (no signal, 401) propagate to the runner, which decides what to show.
 * The cursor and last sync are kept per user, so another account on this device starts from zero.
 */

const cursorKey = (userId: ServerId) => `cursor:${userId}`;
const lastSyncKey = (userId: ServerId) => `last_sync:${userId}`;

export function readCursor(db: Database, userId: ServerId): string {
  return readState(db, cursorKey(userId)) ?? '';
}

export function lastSyncedAt(db: Database, userId: ServerId): string | null {
  return readState(db, lastSyncKey(userId));
}

export type PushSummary = { enviados: number; confirmados: number; rechazados: number };

function toOp(row: ReturnType<typeof readOutbox>[number]): PushOp {
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(row.payload) as Record<string, unknown>;
  } catch {
    payload = {};
  }
  // The server rejects any other timestamp shape; rows written before this rule may differ.
  for (const key of ['updated_at', 'deleted_at'] as const) {
    if (typeof payload[key] === 'string') payload[key] = toIsoInstant(payload[key]);
  }
  return { op_id: row.opId, entity: row.entity, entity_id: row.entityId, operation: row.operation, payload };
}

/**
 * Sends the outbox as it is now, oldest first, in batches. Deletes only the op_ids the server answered
 * (any status: `rejected` is acknowledged so the outbox does not get stuck; the local row stays).
 * Rows written meanwhile go in the next run. A batch with no answers stops the push.
 */
export async function pushOutbox(db: Database, api: SyncApi, { batchSize = MAX_PUSH_OPS } = {}): Promise<PushSummary> {
  const size = Math.max(1, Math.min(batchSize, MAX_PUSH_OPS));
  const rows = readOutbox(db);
  const summary: PushSummary = { enviados: 0, confirmados: 0, rechazados: 0 };
  for (let start = 0; start < rows.length; start += size) {
    const ops = rows.slice(start, start + size).map(toOp);
    summary.enviados += ops.length;
    const sent = new Set(ops.map((op) => op.op_id));
    const { results } = await api.push(ops);
    const answered = (results ?? []).filter((r) => sent.has(r.op_id));
    deleteOutbox(db, [...new Set(answered.map((r) => r.op_id))]);
    summary.confirmados += new Set(answered.map((r) => r.op_id)).size;
    summary.rechazados += answered.filter((r) => r.status === 'rejected').length;
    if (answered.length === 0) break;
  }
  return summary;
}

export type PullSummary = { paginas: number; aplicados: number; ignorados: number; viejos: number; omitidos: number };

/** Applies one page and saves its cursor in a single transaction. No outbox rows are written. */
function applyPage(db: Database, userId: ServerId, changes: readonly PullChange[], cursor: string, summary: PullSummary) {
  db.transaction((tx) => {
    for (const change of changes) {
      let mapped;
      try {
        mapped = recordToRow(change.entity, change.record);
      } catch {
        // Unknown entity, invalid record, or an amount the device cannot hold exactly: skip, never store it lossily.
        summary.omitidos++;
        continue;
      }
      const decision = decide(storedVersion(tx, mapped.entity, mapped.row.id), mapped.row);
      if (decision.action === 'ignore') summary.ignorados++;
      else if (decision.action === 'stale') summary.viejos++;
      else {
        writeRow(tx, { ...mapped, row: { ...mapped.row, version: decision.version } } as typeof mapped);
        summary.aplicados++;
      }
    }
    writeState(tx, cursorKey(userId), cursor);
  });
}

/** Pulls every page after the stored cursor. Stops on `has_more: false` or a cursor that does not move. */
export async function pullChanges(db: Database, api: SyncApi, userId: ServerId): Promise<PullSummary> {
  const summary: PullSummary = { paginas: 0, aplicados: 0, ignorados: 0, viejos: 0, omitidos: 0 };
  let since = readCursor(db, userId);
  for (;;) {
    const page = await api.pull(since, MAX_PULL_LIMIT);
    const changes = Array.isArray(page.changes) ? page.changes : [];
    const cursor = typeof page.cursor === 'string' ? page.cursor : since;
    applyPage(db, userId, changes, cursor, summary);
    summary.paginas++;
    if (!page.has_more || cursor === since) break;
    since = cursor;
  }
  return summary;
}

export type SyncSummary = { push: PushSummary; pull: PullSummary; rechazados: number };

export async function syncOnce(
  db: Database,
  api: SyncApi,
  userId: ServerId,
  now: () => string = () => new Date().toISOString(),
): Promise<SyncSummary> {
  const push = await pushOutbox(db, api);
  const pull = await pullChanges(db, api, userId);
  writeState(db, lastSyncKey(userId), now());
  return { push, pull, rechazados: push.rechazados };
}
