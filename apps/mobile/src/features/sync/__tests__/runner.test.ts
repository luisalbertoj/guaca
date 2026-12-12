import { countOutbox, createAccount, listAccounts } from '@/db/repository';
import { openMemoryDatabase } from '@/db/testing/memory-db';

import { syncOnce } from '../engine';
import { ApiError, SinSenalError } from '../http';
import { createSyncRunner } from '../runner';

// The jest mock of expo-crypto returns zeros; real randomness keeps generated ids unique.
jest.mock('expo-crypto', () => ({
  getRandomValues: (array: Uint8Array<ArrayBuffer>) => jest.requireActual<typeof import('node:crypto')>('node:crypto').getRandomValues(array),
}));

const session = { token: 'tok', userId: 7 };
const NOW = '2026-12-12T15:00:00.000Z';

describe('sync runner', () => {
  it('on a 401 closes the session for that token and keeps local data', async () => {
    const { db } = await openMemoryDatabase();
    createAccount(db, { name: 'Ahorros', type: 'ahorros', currency: 'COP' });
    const onUnauthorized = jest.fn(async () => {});
    const api = {
      push: async () => {
        throw new ApiError(401, { message: 'Unauthenticated.' });
      },
      pull: async () => {
        throw new ApiError(401, null);
      },
    };
    const runner = createSyncRunner({
      getSession: () => session,
      run: (s) => syncOnce(db, api, s.userId, () => NOW),
      onUnauthorized,
      now: () => NOW,
    });

    await runner.sincronizar();

    expect(onUnauthorized).toHaveBeenCalledWith('tok');
    expect(listAccounts(db).all()).toHaveLength(1);
    expect(countOutbox(db)).toBe(1);
    expect(runner.getEstado()).toMatchObject({ corriendo: false, ultima: null });
  });

  it('runs one sync at a time: a second call joins the one in flight', async () => {
    let release!: () => void;
    const run = jest.fn(
      () =>
        new Promise<{ rechazados: number }>((resolve) => {
          release = () => resolve({ rechazados: 0 });
        }),
    );
    const runner = createSyncRunner({ getSession: () => session, run, onUnauthorized: jest.fn(), now: () => NOW });

    const first = runner.sincronizar();
    const second = runner.sincronizar();
    expect(runner.getEstado().corriendo).toBe(true);
    release();
    await Promise.all([first, second]);

    expect(run).toHaveBeenCalledTimes(1);
    expect(runner.getEstado()).toMatchObject({ corriendo: false, ultima: NOW, sinSenal: false });
  });

  it('marks «sin señal» on a network failure and clears it on the next success', async () => {
    const run = jest.fn().mockRejectedValueOnce(new SinSenalError()).mockResolvedValueOnce({ rechazados: 2 });
    const runner = createSyncRunner({ getSession: () => session, run, onUnauthorized: jest.fn(), now: () => NOW });

    await runner.sincronizar();
    expect(runner.getEstado().sinSenal).toBe(true);
    await runner.sincronizar();
    expect(runner.getEstado()).toMatchObject({ sinSenal: false, rechazados: 2 });
  });

  it('does nothing without a session or while paused', async () => {
    const run = jest.fn(async () => ({ rechazados: 0 }));
    let current: typeof session | null = null;
    const runner = createSyncRunner({ getSession: () => current, run, onUnauthorized: jest.fn(), now: () => NOW });
    await runner.sincronizar();
    current = session;
    const resume = await runner.pausar();
    await runner.sincronizar();
    expect(run).not.toHaveBeenCalled();
    resume();
    await runner.sincronizar();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('pausing waits for the sync in flight', async () => {
    let release!: () => void;
    const run = () => new Promise<{ rechazados: number }>((resolve) => (release = () => resolve({ rechazados: 0 })));
    const runner = createSyncRunner({ getSession: () => session, run, onUnauthorized: jest.fn(), now: () => NOW });
    void runner.sincronizar();
    let paused = false;
    const pausing = runner.pausar().then((resume) => {
      paused = true;
      return resume;
    });
    await Promise.resolve();
    expect(paused).toBe(false);
    release();
    (await pausing)();
    expect(paused).toBe(true);
  });
});
