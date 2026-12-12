import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDatosLocales } from '@/features/accounts/use-cuentas';
import { FilaMovimiento } from '@/features/transactions/FilaMovimiento';
import { type Filtro, agruparPorDia, filas, filtrar, hoyLocal } from '@/features/transactions/lista';
import { BotonMas, Campo, GrupoChips } from '@/ui/controles';
import { Pantalla } from '@/ui/Pantalla';
import { Tarjeta } from '@/ui/Tarjeta';
import { Texto } from '@/ui/Texto';
import { spacing } from '@/ui/theme';
import { Vacio } from '@/ui/Vacio';

const FILTROS: readonly { valor: Filtro; texto: string }[] = [
  { valor: 'todos', texto: 'Todos' },
  { valor: 'gasto', texto: 'Gastos' },
  { valor: 'ingreso', texto: 'Ingresos' },
  { valor: 'traslado', texto: 'Traslados' },
];

export default function Movimientos() {
  const { cuentas, categorias, movimientos } = useDatosLocales();
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busqueda, setBusqueda] = useState('');

  const todas = useMemo(() => filas(movimientos, cuentas, categorias), [movimientos, cuentas, categorias]);
  const grupos = useMemo(() => agruparPorDia(filtrar(todas, filtro, busqueda), hoyLocal()), [todas, filtro, busqueda]);

  return (
    <Pantalla titulo="Movimientos">
      <View style={styles.acciones}>
        <View style={styles.buscador}>
          <Campo
            etiqueta="Buscar movimientos"
            placeholder="Taxi, mercado, Ahorros…"
            value={busqueda}
            onChangeText={setBusqueda}
            autoCorrect={false}
            testID="buscar-movimientos"
          />
        </View>
        <BotonMas etiqueta="Nuevo movimiento" onPress={() => router.push('/movimiento/nuevo')} />
      </View>
      <GrupoChips etiqueta="Tipo de movimiento" opciones={FILTROS} valor={filtro} onChange={setFiltro} />

      {todas.length === 0 ? (
        <Vacio mensaje="Aún no hay movimientos. Anota el primero y empezamos la cuenta." />
      ) : grupos.length === 0 ? (
        <Vacio mensaje="Nada coincide con esa búsqueda." />
      ) : (
        grupos.map((grupo) => (
          <View key={grupo.fecha} style={styles.grupo}>
            <View style={styles.encabezado}>
              <Texto variante="recibo" color="tintaSuave" accessibilityRole="header">
                {grupo.titulo}
              </Texto>
              <Texto variante="cifra" color="tintaSuave">
                {grupo.total}
              </Texto>
            </View>
            <Tarjeta>
              {grupo.filas.map((fila) => (
                <FilaMovimiento key={fila.id} fila={fila} />
              ))}
            </Tarjeta>
          </View>
        ))
      )}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  acciones: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing['3'] },
  buscador: { flex: 1 },
  grupo: { gap: spacing['2'] },
  encabezado: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
});
