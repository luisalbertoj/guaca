import type { ServerId } from './contract';
import { SinSenalError, isUnauthorized } from './http';

/**
 * Runs the sync one at a time and keeps the state the screens show. Platform-free so it is testable;
 * `MotorSincronizacion` wires it to the session, the database and the app lifecycle.
 */

export type SyncSession = { token: string; userId: ServerId };

export type EstadoSincronizacion = {
  corriendo: boolean;
  /** ISO time of the last successful sync in this app run (the screens fall back to the stored one). */
  ultima: string | null;
  sinSenal: boolean;
  error: string | null;
  /** Ops the server acknowledged as `rejected` since the app started. */
  rechazados: number;
};

type Deps = {
  getSession: () => SyncSession | null;
  run: (session: SyncSession) => Promise<{ rechazados: number }>;
  onUnauthorized: (token: string) => Promise<void> | void;
  now: () => string;
};

export const ERROR_SINCRONIZACION = 'No pudimos sincronizar. Lo intentamos de nuevo en un minuto.';

export function createSyncRunner(deps: Deps) {
  let estado: EstadoSincronizacion = { corriendo: false, ultima: null, sinSenal: false, error: null, rechazados: 0 };
  const listeners = new Set<() => void>();
  let enCurso: Promise<void> | null = null;
  let pausas = 0;

  const set = (cambios: Partial<EstadoSincronizacion>) => {
    estado = { ...estado, ...cambios };
    listeners.forEach((l) => l());
  };

  async function ejecutar(session: SyncSession): Promise<void> {
    set({ corriendo: true });
    try {
      const { rechazados } = await deps.run(session);
      set({ corriendo: false, ultima: deps.now(), sinSenal: false, error: null, rechazados: estado.rechazados + rechazados });
    } catch (error) {
      if (error instanceof SinSenalError) set({ corriendo: false, sinSenal: true });
      else if (isUnauthorized(error)) {
        // Token revoked or expired: stop syncing, keep local data, ask to sign in again.
        set({ corriendo: false, sinSenal: false, error: null });
        await deps.onUnauthorized(session.token);
      } else {
        // Keep the cause visible in the console: the screen only shows a generic line.
        console.warn('[sync] failed', error, (error as { cause?: unknown })?.cause);
        set({ corriendo: false, sinSenal: false, error: ERROR_SINCRONIZACION });
      }
    }
  }

  return {
    getEstado: () => estado,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Starts a sync, or joins the one already running. Resolves when it ends; never rejects. */
    sincronizar(): Promise<void> {
      if (enCurso) return enCurso;
      if (pausas > 0) return Promise.resolve();
      const session = deps.getSession();
      if (!session) return Promise.resolve();
      enCurso = ejecutar(session).finally(() => {
        enCurso = null;
      });
      return enCurso;
    },
    /** Blocks new syncs and waits for the one in flight. Call the returned function to resume. */
    async pausar(): Promise<() => void> {
      pausas++;
      await enCurso;
      let resumed = false;
      return () => {
        if (resumed) return;
        resumed = true;
        pausas--;
      };
    },
    /** Forgets this run's state (after logout). */
    reiniciar() {
      set({ corriendo: false, ultima: null, sinSenal: false, error: null, rechazados: 0 });
    },
  };
}

export type SyncRunner = ReturnType<typeof createSyncRunner>;
