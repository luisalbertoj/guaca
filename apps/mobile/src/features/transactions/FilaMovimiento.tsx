import { StyleSheet, View } from 'react-native';

import { Disco } from '@/ui/controles';
import { Texto } from '@/ui/Texto';
import { spacing } from '@/ui/theme';

import type { Fila } from './lista';

/** Screen readers hear «menos $45.000» / «más $1.000.000» instead of a bare symbol. */
export function montoHablado(monto: string): string {
  if (monto.startsWith('−')) return `menos ${monto.slice(1)}`;
  if (monto.startsWith('+')) return `más ${monto.slice(1)}`;
  return monto;
}

/** One movement: category disc, name, «categoría · cuenta» and the amount. Incomes stand out in `limon`. */
export function FilaMovimiento({ fila }: { fila: Fila }) {
  const tipo = fila.tipo === 'gasto' ? 'Gasto' : fila.tipo === 'ingreso' ? 'Ingreso' : 'Traslado';
  return (
    <View
      style={styles.fila}
      accessible
      accessibilityLabel={`${tipo}: ${fila.titulo}, ${fila.detalle}, ${montoHablado(fila.monto)}`}
      testID={`movimiento-${fila.titulo}`}>
      <Disco
        icono={fila.tipo === 'traslado' ? 'swap' : (fila.categoria?.icon ?? 'tag')}
        color={fila.tipo === 'traslado' ? 'borde' : (fila.categoria?.color ?? 'borde')}
      />
      <View style={styles.texto}>
        <Texto variante="cuerpoFuerte" numberOfLines={1}>
          {fila.titulo}
        </Texto>
        <Texto variante="nota" color="tintaSuave" numberOfLines={1}>
          {fila.detalle}
        </Texto>
      </View>
      <Texto variante="cifra" color={fila.tipo === 'ingreso' ? 'limonTexto' : 'tinta'}>
        {fila.monto}
      </Texto>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing['3'], paddingVertical: spacing['1'] },
  texto: { flex: 1, gap: spacing['1'] },
});
