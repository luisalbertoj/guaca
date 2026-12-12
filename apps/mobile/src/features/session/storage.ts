import * as SecureStore from 'expo-secure-store';

import type { KeyValueStorage } from './session-store';

/** iOS and Android: the token lives in the Keychain / Keystore. Web uses `storage.web.ts`. */
export const almacenSesion: KeyValueStorage = {
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  removeItem: (key) => SecureStore.deleteItemAsync(key),
};
