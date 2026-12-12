import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useDb } from '@/db/BaseLocal';
import { sesion, useSesion } from '@/features/session/sesion';

import { sincronizacion, usarBase } from './sincronizacion';

/** Every 60 s while signed in and visible (S10). */
export const INTERVALO_MS = 60_000;

/**
 * Mounted once under `BaseLocal`. Triggers: on app start once the stored session is read, right
 * after login (the token changes), every minute while the app is visible, and when it comes back
 * to the foreground. AppState covers web too: react-native-web maps it to document visibility.
 */
export function MotorSincronizacion() {
  const db = useDb();
  const estado = useSesion();
  const token = estado.tipo === 'activa' ? estado.sesion.token : null;

  useEffect(() => {
    usarBase(db);
    void sesion.hydrate();
  }, [db]);

  useEffect(() => {
    if (!token) return;
    void sincronizacion.sincronizar();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void sincronizacion.sincronizar();
    }, INTERVALO_MS);
    const suscripcion = AppState.addEventListener('change', (next) => {
      if (next === 'active') void sincronizacion.sincronizar();
    });
    return () => {
      clearInterval(timer);
      suscripcion.remove();
    };
  }, [db, token]);

  return null;
}
