import { ensureDefaultCategories } from '@/db/categorias-iniciales';
import type { Database } from '@/db/client';
import { countOutbox, wipeLocalData } from '@/db/repository';
import { salidaBloqueada } from '@/features/sync/tiempo';

type Deps = {
  /** Blocks new syncs and waits for the one in flight; returns the resume function. */
  pausar: () => Promise<() => void>;
  /** `POST /auth/logout` for the current token. */
  revocar: () => Promise<void>;
  /** Forgets the stored session. */
  olvidar: () => Promise<void>;
};

export type ResultadoSalida = { ok: true } | { ok: false; pendientes: number; mensaje: string };

/**
 * Logout (S12). Refuses while the outbox has changes. Otherwise revokes the token on the server
 * (best effort: offline or an already revoked token still signs out here), wipes this device's
 * data in one transaction, puts back the default categories so the app stays usable, and forgets
 * the session. The data stays in the person's account.
 */
export async function cerrarSesion(db: Database, deps: Deps): Promise<ResultadoSalida> {
  const reanudar = await deps.pausar();
  try {
    const pendientes = countOutbox(db);
    if (pendientes > 0) return { ok: false, pendientes, mensaje: salidaBloqueada(pendientes) };
    await deps.revocar().catch(() => undefined);
    wipeLocalData(db);
    ensureDefaultCategories(db);
    await deps.olvidar();
    return { ok: true };
  } finally {
    reanudar();
  }
}
