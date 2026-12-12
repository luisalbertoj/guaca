import type { Device, User } from '@/features/sync/contract';

/**
 * The signed-in session of this device (S12). Persisted in a key-value storage
 * (`expo-secure-store` on iOS/Android, `localStorage` on web; see `storage.ts`).
 * After a 401 the token is forgotten but the email is kept to say «Tu sesión se cerró».
 */

export type Sesion = { token: string; user: User; device: Device };

export type EstadoSesion =
  | { tipo: 'cargando' }
  | { tipo: 'sin-sesion' }
  | { tipo: 'cerrada'; correo: string }
  | { tipo: 'activa'; sesion: Sesion };

export type KeyValueStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

/** SecureStore keys allow only letters, digits, «.», «-» and «_». */
export const SESSION_KEY = 'guaca.sesion';

type Persistido = { tipo: 'activa'; sesion: Sesion } | { tipo: 'cerrada'; correo: string };

function leer(raw: string | null): EstadoSesion {
  if (!raw) return { tipo: 'sin-sesion' };
  try {
    const value = JSON.parse(raw) as Persistido;
    if (value.tipo === 'activa' && typeof value.sesion?.token === 'string' && value.sesion.user) return value;
    if (value.tipo === 'cerrada' && typeof value.correo === 'string') return value;
  } catch {
    // Unreadable data: treat as signed out.
  }
  return { tipo: 'sin-sesion' };
}

export function createSessionStore(storage: KeyValueStorage) {
  let estado: EstadoSesion = { tipo: 'cargando' };
  let hidratando: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const set = (next: EstadoSesion) => {
    estado = next;
    listeners.forEach((l) => l());
  };

  const guardar = async (value: Persistido | null) => {
    if (value) await storage.setItem(SESSION_KEY, JSON.stringify(value));
    else await storage.removeItem(SESSION_KEY);
  };

  return {
    get: () => estado,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Reads the stored session once per app run. */
    hydrate(): Promise<void> {
      hidratando ??= storage
        .getItem(SESSION_KEY)
        .catch(() => null)
        .then((raw) => {
          if (estado.tipo === 'cargando') set(leer(raw));
        });
      return hidratando;
    },
    async iniciar(sesion: Sesion) {
      await guardar({ tipo: 'activa', sesion });
      set({ tipo: 'activa', sesion });
    },
    /** A 401 for `token`: forget it, keep local data. Ignored if that token is no longer current. */
    async cerrarPorToken(token: string) {
      if (estado.tipo !== 'activa' || estado.sesion.token !== token) return;
      const correo = estado.sesion.user.email;
      set({ tipo: 'cerrada', correo });
      await guardar({ tipo: 'cerrada', correo });
    },
    async salir() {
      set({ tipo: 'sin-sesion' });
      await guardar(null);
    },
  };
}

export type SessionStore = ReturnType<typeof createSessionStore>;
