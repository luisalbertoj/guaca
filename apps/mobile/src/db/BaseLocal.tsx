import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { BotonSecundario } from '@/ui/controles';
import { Texto } from '@/ui/Texto';
import { spacing } from '@/ui/theme';
import { useColors } from '@/ui/use-theme';

import { TARDANZA_MS, avisoDeError, mensajesApertura } from './apertura';
import { ensureDefaultCategories } from './categorias-iniciales';
import { type Database, openLocalDatabase } from './client';
import migrations from './migrations/migrations';
import { remapDefaultCategoryIds } from './remap-categorias';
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
  remapDefaultCategoryIds(db);
  // Opt-in: a signed-in development build would otherwise push the sample data to a real account.
  if (__DEV__ && process.env.EXPO_PUBLIC_SEED === '1') seedDevelopmentData(db);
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

/** On web a reload also frees an OPFS handle another attempt may hold; native retries the open. */
function reintentar(volverAAbrir: () => void) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.reload();
  else volverAAbrir();
}

/** While opening: a centered message; after `TARDANZA_MS` it explains what may be holding it. */
function Abriendo() {
  const palette = useColors();
  const [tarde, setTarde] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTarde(true), TARDANZA_MS);
    return () => clearTimeout(timer);
  }, []);
  const [titulo, ...detalle] = mensajesApertura(tarde ? TARDANZA_MS : 0);
  return (
    <View style={[styles.centro, { backgroundColor: palette.papel }]} accessibilityLiveRegion="polite">
      <ActivityIndicator color={palette.tinta} accessibilityElementsHidden importantForAccessibility="no" />
      <Texto variante="tituloSm" style={styles.texto}>
        {titulo}
      </Texto>
      {detalle.map((texto) => (
        <Texto key={texto} color="tintaSuave" style={styles.texto}>
          {texto}
        </Texto>
      ))}
    </View>
  );
}

/** Opens the on-device database and brings it to the latest schema before any screen reads it. */
export function BaseLocal({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'abriendo' });
  const [intento, setIntento] = useState(0);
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
  }, [intento]);

  const volverAAbrir = useCallback(() => {
    setEstado({ tipo: 'abriendo' });
    setIntento((n) => n + 1);
  }, []);

  if (estado.tipo === 'error') {
    const aviso = avisoDeError(estado.mensaje);
    return (
      <View style={[styles.centro, { backgroundColor: palette.papel }]}>
        <Texto variante="tituloSm">No pudimos abrir tus datos</Texto>
        {aviso ? <Texto>{aviso}</Texto> : null}
        <Texto color="tintaSuave">Cierra y vuelve a abrir Guaca. Detalle: {estado.mensaje}</Texto>
        <BotonSecundario onPress={() => reintentar(volverAAbrir)} testID="reintentar-base">
          Reintentar
        </BotonSecundario>
      </View>
    );
  }
  if (estado.tipo === 'abriendo') return <Abriendo />;
  return <DbContext.Provider value={estado.db}>{children}</DbContext.Provider>;
}

const styles = StyleSheet.create({
  centro: { flex: 1, justifyContent: 'center', padding: spacing['6'], gap: spacing['2'] },
  texto: { textAlign: 'center' },
});
