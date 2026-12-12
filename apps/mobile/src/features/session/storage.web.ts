import type { KeyValueStorage } from './session-store';

/** Web: `localStorage`. The server expires web tokens after 30 days. */
export const almacenSesion: KeyValueStorage = {
  getItem: async (key) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(key)),
  setItem: async (key, value) => {
    localStorage.setItem(key, value);
  },
  removeItem: async (key) => {
    localStorage.removeItem(key);
  },
};
