import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { useDb } from '@/db/BaseLocal';
import { listDevices, logout, revokeDevice } from '@/features/session/auth-api';
import { cerrarSesion } from '@/features/session/cerrar-sesion';
import { sesion, useSesion } from '@/features/session/sesion';
import type { Sesion } from '@/features/session/session-store';
import type { DevicePlatform, DeviceSummary } from '@/features/sync/contract';
import { lastSyncedAt } from '@/features/sync/engine';
import { SinSenalError, isUnauthorized } from '@/features/sync/http';
import { sincronizacion, useEstadoSincronizacion } from '@/features/sync/sincronizacion';
import { cambiosPorSubir, haceCuanto } from '@/features/sync/tiempo';
import { usePendientes } from '@/features/sync/use-pendientes';
import { BotonPrincipal, BotonSecundario, Enlace } from '@/ui/controles';
import { ErrorFormulario, HojaFormulario, Seccion } from '@/ui/HojaFormulario';
import { Tarjeta } from '@/ui/Tarjeta';
import { Texto } from '@/ui/Texto';
import { Tiquete } from '@/ui/Tiquete';
import { spacing } from '@/ui/theme';

const PLATAFORMAS: Record<DevicePlatform, string> = { ios: 'iOS', android: 'Android', web: 'Web' };

/** Asks before revoking another device. `Alert` has no buttons on web, so web uses `confirm`. */
function confirmar(nombre: string): Promise<boolean> {
  const titulo = `¿Cerrar sesión en ${nombre}?`;
  const mensaje = 'Ese dispositivo deja de sincronizar. Lo que tenga guardado no se borra de tu cuenta.';
  if (Platform.OS === 'web') return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${titulo}\n\n${mensaje}`));
  return new Promise((resolve) =>
    Alert.alert(titulo, mensaje, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Cerrar sesión', style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

function cerrarHoja() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

function TiqueteSincronizacion({ actual }: { actual: Sesion }) {
  const db = useDb();
  const estado = useEstadoSincronizacion();
  const pendientes = usePendientes();
  const ultima = estado.ultima ?? lastSyncedAt(db, actual.user.id);

  return (
    <Tiquete
      testID="tiquete-sincronizacion"
      cabeza={
        <>
          <Texto variante="recibo" color="tintaSuave">
            SINCRONIZACIÓN
          </Texto>
          <Fila rotulo="ÚLTIMA" valor={ultima ? haceCuanto(ultima) : 'Todavía no'} />
          <Fila rotulo="POR SUBIR" valor={pendientes === 0 ? 'Nada' : cambiosPorSubir(pendientes)} />
          {estado.sinSenal ? <Texto color="tintaSuave">Sin señal. Se sincroniza al volver.</Texto> : null}
          {estado.error ? <Texto color="guayabaTexto">{estado.error}</Texto> : null}
        </>
      }>
      <BotonPrincipal onPress={() => void sincronizacion.sincronizar()} disabled={estado.corriendo} testID="sincronizar-ahora">
        {estado.corriendo ? 'Sincronizando…' : 'Sincronizar ahora'}
      </BotonPrincipal>
    </Tiquete>
  );
}

function Fila({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={styles.fila}>
      <Texto variante="recibo" color="tintaSuave">
        {rotulo}
      </Texto>
      <Texto variante="cifra">{valor}</Texto>
    </View>
  );
}

type Lista = { tipo: 'cargando' } | { tipo: 'lista'; dispositivos: DeviceSummary[] } | { tipo: 'error'; mensaje: string };

function Dispositivos({ actual }: { actual: Sesion }) {
  const [lista, setLista] = useState<Lista>({ tipo: 'cargando' });
  const [vuelta, setVuelta] = useState(0);

  const fallar = useCallback(
    async (error: unknown) => {
      if (isUnauthorized(error)) {
        await sesion.cerrarPorToken(actual.token);
        return;
      }
      setLista({
        tipo: 'error',
        mensaje:
          error instanceof SinSenalError
            ? 'Sin señal. Para ver tus dispositivos necesitas conexión.'
            : 'No pudimos cargar tus dispositivos. Intenta de nuevo en un momento.',
      });
    },
    [actual.token],
  );

  useEffect(() => {
    let vigente = true;
    listDevices(actual.token)
      .then(({ devices }) => {
        if (vigente) setLista({ tipo: 'lista', dispositivos: devices ?? [] });
      })
      .catch((error: unknown) => {
        if (vigente) void fallar(error);
      });
    return () => {
      vigente = false;
    };
  }, [actual.token, fallar, vuelta]);

  const revocar = async (dispositivo: DeviceSummary) => {
    if (!(await confirmar(dispositivo.name))) return;
    try {
      await revokeDevice(actual.token, dispositivo.id);
      setVuelta((n) => n + 1);
    } catch (error) {
      await fallar(error);
    }
  };

  return (
    <Seccion titulo="Dispositivos">
      {lista.tipo === 'cargando' ? <Texto color="tintaSuave">Consultando…</Texto> : null}
      {lista.tipo === 'error' ? <Texto color="tintaSuave">{lista.mensaje}</Texto> : null}
      {lista.tipo === 'lista'
        ? lista.dispositivos.map((d) => (
            <Tarjeta key={String(d.id)}>
              <Texto variante="cuerpoFuerte">{d.name}</Texto>
              <Texto color="tintaSuave">
                {PLATAFORMAS[d.platform] ?? d.platform} ·{' '}
                {d.current ? 'Este dispositivo' : d.last_used_at ? `Usado ${haceCuanto(d.last_used_at)}` : 'Sin uso todavía'}
              </Texto>
              {d.current ? null : (
                <Enlace onPress={() => void revocar(d)} testID={`cerrar-sesion-ahi-${d.id}`}>
                  Cerrar sesión ahí
                </Enlace>
              )}
            </Tarjeta>
          ))
        : null}
    </Seccion>
  );
}

/** «Sesión» (docs/pantallas.md §7): sync ticket, devices and logout. */
export default function PantallaSesion() {
  const db = useDb();
  const estado = useSesion();
  const [error, setError] = useState<string | null>(null);
  const [saliendo, setSaliendo] = useState(false);

  if (estado.tipo !== 'activa') {
    return (
      <HojaFormulario titulo="Sesión">
        <Texto>
          {estado.tipo === 'cerrada'
            ? 'Tu sesión se cerró. Entra de nuevo para seguir sincronizando.'
            : 'Tus datos viven solo en este dispositivo.'}
        </Texto>
        <BotonSecundario onPress={() => router.replace('/sesion/entrar')} testID="ir-a-entrar">
          {estado.tipo === 'cerrada' ? 'Iniciar sesión' : 'Iniciar sesión para sincronizar'}
        </BotonSecundario>
      </HojaFormulario>
    );
  }

  const actual = estado.sesion;
  const salir = async () => {
    setSaliendo(true);
    setError(null);
    const resultado = await cerrarSesion(db, {
      pausar: () => sincronizacion.pausar(),
      revocar: () => logout(actual.token),
      olvidar: () => sesion.salir(),
    });
    setSaliendo(false);
    if (!resultado.ok) {
      setError(resultado.mensaje);
      return;
    }
    sincronizacion.reiniciar();
    cerrarHoja();
  };

  return (
    <HojaFormulario titulo={actual.user.name}>
      <Texto color="tintaSuave">{actual.user.email}</Texto>
      <TiqueteSincronizacion actual={actual} />
      <Dispositivos actual={actual} />
      <ErrorFormulario mensaje={error} />
      <BotonSecundario onPress={() => void salir()} disabled={saliendo} testID="cerrar-sesion">
        Cerrar sesión
      </BotonSecundario>
      <Texto variante="nota" color="tintaSuave">
        Al cerrar se borran los datos de este dispositivo (quedan en tu cuenta).
      </Texto>
    </HojaFormulario>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing['3'] },
});
