import { createSessionStore, type KeyValueStorage } from '../session-store';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: async (k) => data[k] ?? null,
    setItem: async (k, v) => {
      data[k] = v;
    },
    removeItem: async (k) => {
      delete data[k];
    },
  };
}

const sesion = {
  token: 'plain-token',
  user: { id: 7, name: 'Ana', email: 'ana@correo.co' },
  device: { id: 3, name: 'iPhone de Ana', platform: 'ios' as const },
};

describe('session store (S12)', () => {
  it('starts loading and hydrates to signed out when nothing is stored', async () => {
    const store = createSessionStore(memoryStorage());
    expect(store.get()).toEqual({ tipo: 'cargando' });
    await store.hydrate();
    expect(store.get()).toEqual({ tipo: 'sin-sesion' });
  });

  it('persists a session and restores it on the next start', async () => {
    const storage = memoryStorage();
    const store = createSessionStore(storage);
    await store.hydrate();
    await store.iniciar(sesion);
    expect(store.get()).toEqual({ tipo: 'activa', sesion });

    const next = createSessionStore(storage);
    await next.hydrate();
    expect(next.get()).toEqual({ tipo: 'activa', sesion });
  });

  it('on a 401 forgets the token but remembers the email to show «sesión cerrada»', async () => {
    const storage = memoryStorage();
    const store = createSessionStore(storage);
    await store.iniciar(sesion);
    await store.cerrarPorToken('plain-token');
    expect(store.get()).toEqual({ tipo: 'cerrada', correo: 'ana@correo.co' });
    expect(JSON.stringify(storage.data)).not.toContain('plain-token');
  });

  it('ignores a 401 for a token that is no longer the current one', async () => {
    const store = createSessionStore(memoryStorage());
    await store.iniciar(sesion);
    await store.cerrarPorToken('old-token');
    expect(store.get().tipo).toBe('activa');
  });

  it('logout removes everything', async () => {
    const storage = memoryStorage();
    const store = createSessionStore(storage);
    await store.iniciar(sesion);
    await store.salir();
    expect(store.get()).toEqual({ tipo: 'sin-sesion' });
    expect(storage.data).toEqual({});
  });

  it('notifies subscribers', async () => {
    const store = createSessionStore(memoryStorage());
    const listener = jest.fn();
    store.subscribe(listener);
    await store.iniciar(sesion);
    expect(listener).toHaveBeenCalled();
  });

  it('treats unreadable stored data as signed out', async () => {
    const store = createSessionStore(memoryStorage({ 'guaca.sesion': '{not json' }));
    await store.hydrate();
    expect(store.get()).toEqual({ tipo: 'sin-sesion' });
  });
});
