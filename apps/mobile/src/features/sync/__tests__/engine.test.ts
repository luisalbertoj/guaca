import { eq } from 'drizzle-orm';

import { countOutbox, createAccount, createCategory } from '@/db/repository';
import { accounts, categories, outbox } from '@/db/schema';
import { openMemoryDatabase } from '@/db/testing/memory-db';

import type { PullResponse, PushOp, PushResponse } from '../contract';
import { type SyncApi, lastSyncedAt, pullChanges, pushOutbox, readCursor, syncOnce } from '../engine';

const T1 = '2026-12-12T10:00:00.000Z';
const T2 = '2026-12-12T11:00:00.000Z';

function clockAt(now: string, prefix = 'id') {
  let n = 0;
  return { now: () => now, newId: () => `${prefix}-${String(++n).padStart(4, '0')}` };
}


function fakeApi(overrides: Partial<SyncApi> = {}) {
  const pushed: PushOp[][] = [];
  const pulls: string[] = [];
  const api: SyncApi = {
    push: async (ops) => {
      pushed.push(ops);
      return { results: ops.map((op) => ({ op_id: op.op_id, status: 'applied' as const })) };
    },
    pull: async (since) => {
      pulls.push(since);
      return { changes: [], cursor: since || '0', has_more: false };
    },
    ...overrides,
  };
  return { api, pushed, pulls };
}

const accountRecord = (over: Record<string, unknown> = {}) => ({
  id: 'acc-1',
  name: 'Ahorros',
  type: 'ahorros',
  currency: 'COP',
  opening_balance_minor: '150000',
  statement_day: null,
  updated_at: T2,
  version: 2,
  deleted_at: null,
  ...over,
});

describe('pushOutbox', () => {
  it('sends the outbox in created_at order, ties by insertion, and deletes the answered op_ids', async () => {
    const { db } = await openMemoryDatabase();
    createAccount(db, { name: 'B', type: 'ahorros', currency: 'COP' }, clockAt(T2));
    createAccount(db, { name: 'A', type: 'ahorros', currency: 'COP' }, clockAt(T1, 'z'));
    createCategory(db, { name: 'C', kind: 'gasto', icon: 'tag', color: 'lulo' }, clockAt(T1, 'y'));
    const { api, pushed } = fakeApi();

    const summary = await pushOutbox(db, api);

    expect(pushed).toHaveLength(1);
    expect(pushed[0].map((op) => op.entity_id)).toEqual(['z-0001', 'y-0001', 'id-0001']);
    expect(pushed[0][0]).toMatchObject({ entity: 'accounts', operation: 'upsert', payload: { id: 'z-0001', name: 'A', opening_balance_minor: '0' } });
    expect(summary).toEqual({ enviados: 3, confirmados: 3, rechazados: 0 });
    expect(countOutbox(db)).toBe(0);
  });

  it('deletes only the op_ids present in results (any status) and counts rejected', async () => {
    const { db } = await openMemoryDatabase();
    for (const name of ['A', 'B', 'C']) createAccount(db, { name, type: 'ahorros', currency: 'COP' }, clockAt(T1, name));
    const ids = db.select().from(outbox).all().map((o) => o.opId);
    const { api } = fakeApi({
      push: async (): Promise<PushResponse> => ({
        results: [
          { op_id: ids[0], status: 'stale' },
          { op_id: ids[1], status: 'rejected', error: 'invalid payload' },
          { op_id: 'not-sent', status: 'applied' },
        ],
      }),
    });

    const summary = await pushOutbox(db, api);

    expect(summary).toEqual({ enviados: 3, confirmados: 2, rechazados: 1 });
    expect(db.select().from(outbox).all().map((o) => o.opId)).toEqual([ids[2]]);
  });

  it('sends batches of at most the batch size and stops when a batch gets no answers', async () => {
    const { db } = await openMemoryDatabase();
    for (let i = 0; i < 5; i++) createAccount(db, { name: `C${i}`, type: 'ahorros', currency: 'COP' }, clockAt(T1, `c${i}`));
    const sizes: number[] = [];
    const { api } = fakeApi({
      push: async (ops) => {
        sizes.push(ops.length);
        return { results: sizes.length === 1 ? ops.map((op) => ({ op_id: op.op_id, status: 'applied' as const })) : [] };
      },
    });

    await pushOutbox(db, api, { batchSize: 2 });

    expect(sizes).toEqual([2, 2]);
    expect(countOutbox(db)).toBe(3);
  });

  it('sends updated_at and deleted_at in exactly the toISOString shape the server accepts', async () => {
    const { db } = await openMemoryDatabase();
    const payload = { id: 'a1', name: 'A', updated_at: '2026-12-12T10:00:00.123456+00:00', deleted_at: '2026-12-12T05:00:00-05:00', version: 2 };
    db.insert(outbox).values({ opId: 'op-1', entity: 'accounts', entityId: 'a1', operation: 'delete', payload: JSON.stringify(payload), createdAt: T1 }).run();
    const { api, pushed } = fakeApi();
    await pushOutbox(db, api);
    expect(pushed[0][0].payload).toEqual({ ...payload, updated_at: '2026-12-12T10:00:00.123Z', deleted_at: '2026-12-12T10:00:00.000Z' });
  });

  it('never sends more than 500 ops per request', async () => {
    const { db } = await openMemoryDatabase();
    db.transaction((tx) => {
      for (let i = 0; i < 501; i++) {
        tx.insert(outbox).values({ opId: `op-${i}`, entity: 'accounts', entityId: `a-${i}`, operation: 'upsert', payload: '{}', createdAt: T1 }).run();
      }
    });
    const { api, pushed } = fakeApi();
    await pushOutbox(db, api);
    expect(pushed.map((b) => b.length)).toEqual([500, 1]);
  });
});

describe('pullChanges', () => {
  it('applies new rows without writing outbox entries and saves the cursor per user', async () => {
    const { db } = await openMemoryDatabase();
    const { api, pulls } = fakeApi({
      pull: async (since): Promise<PullResponse> => {
        pulls.push(since);
        return { changes: [{ entity: 'accounts', record: accountRecord() }], cursor: '42', has_more: false };
      },
    });

    const summary = await pullChanges(db, api, 7);

    expect(pulls).toEqual(['']);
    expect(summary.aplicados).toBe(1);
    expect(db.select().from(accounts).all()).toEqual([
      expect.objectContaining({ id: 'acc-1', name: 'Ahorros', openingBalanceMinor: 150000, version: 2, updatedAt: T2 }),
    ]);
    expect(countOutbox(db)).toBe(0);
    expect(readCursor(db, 7)).toBe('42');
    expect(readCursor(db, 8)).toBe('');
  });

  it('follows has_more from the stored cursor until the last page', async () => {
    const { db } = await openMemoryDatabase();
    const pages: Record<string, PullResponse> = {
      '': { changes: [{ entity: 'accounts', record: accountRecord({ id: 'a' }) }], cursor: '1', has_more: true },
      '1': { changes: [{ entity: 'accounts', record: accountRecord({ id: 'b' }) }], cursor: '2', has_more: false },
    };
    const { api, pulls } = fakeApi({
      pull: async (since) => {
        pulls.push(since);
        return pages[since];
      },
    });
    await pullChanges(db, api, 1);
    expect(pulls).toEqual(['', '1']);
    expect(readCursor(db, 1)).toBe('2');

    pages['2'] = { changes: [], cursor: '2', has_more: false };
    await pullChanges(db, api, 1);
    expect(pulls).toEqual(['', '1', '2']);
  });

  it('stops when has_more is true but the cursor did not move', async () => {
    const { db } = await openMemoryDatabase();
    let calls = 0;
    const { api } = fakeApi({
      pull: async () => {
        calls++;
        return { changes: [], cursor: '5', has_more: true };
      },
    });
    await pullChanges(db, api, 1);
    expect(calls).toBeLessThanOrEqual(2);
  });

  it('applies S8 against the local row', async () => {
    const { db } = await openMemoryDatabase();
    createAccount(db, { id: 'acc-1', name: 'Local', type: 'ahorros', currency: 'COP' }, clockAt(T1));
    const respond = (record: Record<string, unknown>) =>
      fakeApi({ pull: async () => ({ changes: [{ entity: 'accounts', record }], cursor: 'c', has_more: false }) }).api;
    const local = () => db.select().from(accounts).where(eq(accounts.id, 'acc-1')).get()!;

    // Same version, earlier updated_at: stale, local stays.
    expect((await pullChanges(db, respond(accountRecord({ name: 'Old', version: 1, updated_at: '2026-12-12T09:00:00.000Z' })), 1)).viejos).toBe(1);
    expect(local().name).toBe('Local');

    // Own echo (same version and instant): no-op.
    expect((await pullChanges(db, respond(accountRecord({ name: 'Local', version: 1, updated_at: T1 })), 1)).viejos).toBe(1);

    // Higher version wins.
    await pullChanges(db, respond(accountRecord({ name: 'Remote', version: 2, updated_at: T1 })), 1);
    expect(local()).toMatchObject({ name: 'Remote', version: 2 });

    // Incoming delete wins and keeps the max version.
    await pullChanges(db, respond(accountRecord({ name: 'Remote', version: 1, deleted_at: T2 })), 1);
    expect(local()).toMatchObject({ deletedAt: T2, version: 2 });

    // A deleted local row ignores later upserts.
    const after = await pullChanges(db, respond(accountRecord({ name: 'Back', version: 9 })), 1);
    expect(after.ignorados).toBe(1);
    expect(local()).toMatchObject({ name: 'Remote', deletedAt: T2 });

    expect(countOutbox(db)).toBe(1); // only the original local create
  });

  it('skips a record it cannot store exactly, keeps going and still saves the cursor', async () => {
    const { db } = await openMemoryDatabase();
    const { api } = fakeApi({
      pull: async () => ({
        changes: [
          { entity: 'accounts', record: accountRecord({ id: 'huge', opening_balance_minor: '9007199254740993' }) },
          { entity: 'budgets', record: { id: 'x' } },
          { entity: 'categories', record: { id: 'c1', name: 'Mercado', kind: 'gasto', parent_id: null, icon: 'tag', color: 'limon', updated_at: T1, version: 1, deleted_at: null } },
        ],
        cursor: '9',
        has_more: false,
      }),
    });
    const summary = await pullChanges(db, api, 1);
    expect(summary).toMatchObject({ aplicados: 1, omitidos: 2 });
    expect(db.select().from(accounts).all()).toHaveLength(0);
    expect(db.select().from(categories).all().map((c) => c.id)).toEqual(['c1']);
    expect(readCursor(db, 1)).toBe('9');
  });
});

describe('syncOnce', () => {
  it('pushes before pulling and records the last successful sync', async () => {
    const { db } = await openMemoryDatabase();
    createAccount(db, { name: 'A', type: 'ahorros', currency: 'COP' });
    const order: string[] = [];
    const { api } = fakeApi({
      push: async (ops) => {
        order.push('push');
        return { results: ops.map((op) => ({ op_id: op.op_id, status: 'applied' as const })) };
      },
      pull: async () => {
        order.push('pull');
        return { changes: [], cursor: '1', has_more: false };
      },
    });
    await syncOnce(db, api, 1, () => T2);
    expect(order).toEqual(['push', 'pull']);
    expect(lastSyncedAt(db, 1)).toBe(T2);
  });
});
