import { count, sql } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDb } from '@/db/BaseLocal';
import { outbox } from '@/db/schema';
import { Tarjeta } from '@/ui/Tarjeta';
import { Texto } from '@/ui/Texto';
import { spacing } from '@/ui/theme';

import { apiBaseUrl, fetchHealth } from './api';

type Estado = { tipo: 'cargando' } | { tipo: 'listo'; valor: string } | { tipo: 'error'; mensaje: string };

function useEstado(cargar: (signal: AbortSignal) => Promise<string>): Estado {
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  useEffect(() => {
    const controller = new AbortController();
    cargar(controller.signal)
      .then((valor) => setEstado({ tipo: 'listo', valor }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setEstado({ tipo: 'error', mensaje: error instanceof Error ? error.message : String(error) });
      });
    return () => controller.abort();
  }, [cargar]);
  return estado;
}

const cargarVersionApi = (signal: AbortSignal) => fetchHealth(signal).then((health) => health.version);

function Fila({ rotulo, estado, testID }: { rotulo: string; estado: Estado; testID: string }) {
  const texto =
    estado.tipo === 'cargando' ? 'Consultando…' : estado.tipo === 'listo' ? estado.valor : estado.mensaje;
  return (
    <View style={styles.fila}>
      <Texto variante="recibo" color="tintaSuave">
        {rotulo}
      </Texto>
      <Texto
        variante="cifra"
        color={estado.tipo === 'error' ? 'guayabaTexto' : 'tinta'}
        testID={testID}
        accessibilityLabel={`${rotulo}: ${estado.tipo === 'error' ? 'no disponible, ' : ''}${texto}`}>
        {estado.tipo === 'error' ? `No disponible · ${texto}` : texto}
      </Texto>
    </View>
  );
}

/** The local database answers, and how many changes wait in the outbox for the sync of milestone 2. */
function useEstadoBase(): { base: Estado; pendientes: Estado } {
  const db = useDb();
  const base = useMemo<Estado>(() => {
    try {
      const row = db.get<{ version: string }>(sql`select sqlite_version() as version`);
      return { tipo: 'listo', valor: `SQLite ${row.version}` };
    } catch (error) {
      return { tipo: 'error', mensaje: error instanceof Error ? error.message : String(error) };
    }
  }, [db]);
  const { data } = useLiveQuery(db.select({ total: count() }).from(outbox));
  const total = data[0]?.total ?? 0;
  return {
    base,
    pendientes: { tipo: 'listo', valor: total === 1 ? '1 cambio' : `${total} cambios` },
  };
}

/** Milestone 0 check, kept on Inicio: the API answers and the local database opens. */
export function EstadoSistema() {
  const api = useEstado(cargarVersionApi);
  const { base, pendientes } = useEstadoBase();

  return (
    <Tarjeta>
      <Texto variante="tituloSm">Estado de Guaca</Texto>
      <Fila rotulo="Versión de la API" estado={api} testID="version-api" />
      <Fila rotulo="Base en este dispositivo" estado={base} testID="sqlite-local" />
      <Fila rotulo="Por sincronizar" estado={pendientes} testID="outbox-pendientes" />
      <Texto variante="nota" color="tintaSuave">
        API: {apiBaseUrl()}
      </Texto>
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  fila: { gap: spacing['1'] },
});
