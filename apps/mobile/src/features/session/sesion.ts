import { useSyncExternalStore } from 'react';

import { createSessionStore, type EstadoSesion } from './session-store';
import { almacenSesion } from './storage';

/** The one session store of the app. */
export const sesion = createSessionStore(almacenSesion);

export function useSesion(): EstadoSesion {
  return useSyncExternalStore(sesion.subscribe, sesion.get, sesion.get);
}
