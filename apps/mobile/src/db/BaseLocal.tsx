import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { type ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Texto } from '@/ui/Texto';
import { spacing } from '@/ui/theme';
import { useColors } from '@/ui/use-theme';

import { ensureDefaultCategories } from './categorias-iniciales';
import { type Database, openLocalDatabase } from './client';
import migrations from './migrations/migrations';
import { seedDevelopmentData } from './seed';

const DbContext = createContext<Database | null>(null);

/** The local database, ready and migrated. Only usable below `BaseLocal`. */
export function useDb(): Database {
  const db = useContext(DbContext);
  if (!db) throw new Error('useDb needs <BaseLocal> above it');
  return db;
}

type Estado = { tipo: 'abriendo' } | { tipo: 'lista'; db: Database } | { tipo: 'error'; mensaje: string };

async function abrirYMigrar(): Promise<Database> {
  const db = await openLocalDatabase();
  await migrate(db, migrations);
  if (__DEV__) seedDevelopmentData(db);
  ensureDefaultCategories(db);
  return db;
}

/**
 * One connection per app run. Effects may run twice (React strict mode, fast refresh), and two
 * connections migrating the same file at once fail on web.
 */
let preparada: Promise<Database> | null = null;
function prepararBase(): Promise<Database> {
  preparada ??= abrirYMigrar().catch((error: unknown) => {
    preparada = null;
    throw error;
  });
  return preparada;
}

function describir(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const causa = error.cause instanceof Error ? ` (${error.cause.message})` : '';
  return error.message.split('\n')[0] + causa;
}

/** Opens the on-device database and brings it to the latest schema before any screen reads it. */
export function BaseLocal({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'abriendo' });
  const palette = useColors();

  useEffect(() => {
    let vigente = true;
    prepararBase()
      .then((db) => vigente && setEstado({ tipo: 'lista', db }))
      .catch((error: unknown) => {
        if (vigente) setEstado({ tipo: 'error', mensaje: describir(error) });
      });
    return () => {
      vigente = false;
    };
  }, []);

  if (estado.tipo === 'error') {
    return (
      <View style={[styles.centro, { backgroundColor: palette.papel }]}>
        <Texto variante="tituloSm">No pudimos abrir tus datos</Texto>
        <Texto color="tintaSuave">Cierra y vuelve a abrir Guaca. Detalle: {estado.mensaje}</Texto>
      </View>
    );
  }
  if (estado.tipo === 'abriendo') return null;
  return <DbContext.Provider value={estado.db}>{children}</DbContext.Provider>;
}

const styles = StyleSheet.create({
  centro: { flex: 1, justifyContent: 'center', padding: spacing['6'], gap: spacing['2'] },
});
