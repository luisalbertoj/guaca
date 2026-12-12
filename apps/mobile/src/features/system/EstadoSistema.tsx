import { sql } from 'drizzle-orm';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDb } from '@/db/BaseLocal';
import { useSesion } from '@/features/session/sesion';
import { lastSyncedAt } from '@/features/sync/engine';
import { useEstadoSincronizacion } from '@/features/sync/sincronizacion';
import { cambiosPorSubir, haceCuanto } from '@/features/sync/tiempo';
import { usePendientes } from '@/features/sync/use-pendientes';
import { BotonSecundario, Enlace } from '@/ui/controles';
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
  const total = usePendientes();
  return {
    base,
    pendientes: { tipo: 'listo', valor: total === 1 ? '1 cambio' : `${total} cambios` },
  };
}

/** The sync line of the card, by session state (docs/pantallas.md §7, «Entrada desde Inicio»). */
function Sincronizacion() {
  const db = useDb();
  const estado = useSesion();
  const sync = useEstadoSincronizacion();
  const pendientes = usePendientes();

  if (estado.tipo === 'cargando') return null;
  if (estado.tipo === 'sin-sesion' || estado.tipo === 'cerrada') {
    const cerrada = estado.tipo === 'cerrada';
    return (
      <View style={styles.bloque} testID="estado-sesion">
        <Texto>
          {cerrada
            ? 'Tu sesión se cerró. Entra de nuevo para seguir sincronizando.'
            : 'Tus datos viven solo en este dispositivo.'}
        </Texto>
        <BotonSecundario onPress={() => router.push('/sesion/entrar')} testID="iniciar-sesion">
          {cerrada ? 'Iniciar sesión' : 'Iniciar sesión para sincronizar'}
        </BotonSecundario>
      </View>
    );
  }

  const ultima = sync.ultima ?? lastSyncedAt(db, estado.sesion.user.id);
  let linea: string;
  if (sync.sinSenal) linea = 'Sin señal. Se sincroniza al volver.';
  else if (pendientes > 0) linea = cambiosPorSubir(pendientes);
  else if (ultima) linea = `Al día · ${haceCuanto(ultima)}`;
  else linea = 'Sincronizando…';

  return (
    <View style={styles.bloque} testID="estado-sesion">
      <Texto variante="recibo" color="tintaSuave">
        SINCRONIZACIÓN
      </Texto>
      <Texto variante="cuerpoFuerte" testID="linea-sincronizacion">
        {linea}
      </Texto>
      {sync.error ? <Texto color="guayabaTexto">{sync.error}</Texto> : null}
      <Texto color="tintaSuave">{estado.sesion.user.email}</Texto>
      <Enlace onPress={() => router.push('/sesion')} testID="ver-sesion">
        Ver sesión
      </Enlace>
    </View>
  );
}

/** Inicio's status card: the sync state, plus the milestone 0 checks (API answers, local database opens). */
export function EstadoSistema() {
  const api = useEstado(cargarVersionApi);
  const { base, pendientes } = useEstadoBase();

  return (
    <Tarjeta>
      <Texto variante="tituloSm">Estado de Guaca</Texto>
      <Sincronizacion />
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
  bloque: { gap: spacing['2'] },
});
