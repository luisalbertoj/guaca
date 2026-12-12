import { useSyncExternalStore } from 'react';

import type { Database } from '@/db/client';
import { sesion } from '@/features/session/sesion';

import { createSyncApi } from './api';
import { syncOnce } from './engine';
import { type EstadoSincronizacion, createSyncRunner } from './runner';

/**
 * The app's sync runner, bound to the session store. The database arrives once it is open
 * (`MotorSincronizacion` sets it); until then a sync request does nothing.
 */
let baseAbierta: Database | null = null;

export function usarBase(db: Database) {
  baseAbierta = db;
}

export const sincronizacion = createSyncRunner({
  getSession: () => {
    const estado = sesion.get();
    if (estado.tipo !== 'activa' || !baseAbierta) return null;
    return { token: estado.sesion.token, userId: estado.sesion.user.id };
  },
  run: (s) => syncOnce(baseAbierta!, createSyncApi(s.token), s.userId),
  onUnauthorized: (token) => sesion.cerrarPorToken(token),
  now: () => new Date().toISOString(),
});

export function useEstadoSincronizacion(): EstadoSincronizacion {
  return useSyncExternalStore(sincronizacion.subscribe, sincronizacion.getEstado, sincronizacion.getEstado);
}
