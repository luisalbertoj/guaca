import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tarjeta } from '@/ui/Tarjeta';
import { Texto } from '@/ui/Texto';
import { spacing } from '@/ui/theme';

import { apiBaseUrl, fetchHealth } from './api';
import { checkLocalDatabase } from './local-database';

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
const cargarBaseLocal = () => checkLocalDatabase();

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

/** Milestone 0 check: the API answers and the local database opens. */
export function EstadoSistema() {
  const api = useEstado(cargarVersionApi);
  const base = useEstado(cargarBaseLocal);

  return (
    <Tarjeta>
      <Texto variante="tituloSm">Estado de Guaca</Texto>
      <Fila rotulo="Versión de la API" estado={api} testID="version-api" />
      <Fila rotulo="Base en este dispositivo" estado={base} testID="sqlite-local" />
      <Texto variante="nota" color="tintaSuave">
        API: {apiBaseUrl()}
      </Texto>
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  fila: { gap: spacing['1'] },
});
