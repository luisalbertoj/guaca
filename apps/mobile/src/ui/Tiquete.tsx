import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, shadows, spacing, strokes } from './theme';
import { useColors, useThemeName } from './use-theme';

/**
 * The Guaca ticket (design line, «El motivo: el tiquete»): a card with two side notches and a
 * perforated line between the head and the stub. For what is «handed over»; use sparingly.
 */
export function Tiquete({ cabeza, children, testID }: { cabeza: ReactNode; children?: ReactNode; testID?: string }) {
  const palette = useColors();
  const s = shadows.sticker[useThemeName()];
  return (
    <View
      testID={testID}
      style={[
        styles.tiquete,
        {
          backgroundColor: palette.papelAlto,
          borderColor: palette.contorno,
          boxShadow: `${s.offsetX}px ${s.offsetY}px ${s.blur}px ${s.color}`,
        },
      ]}>
      <View style={styles.parte}>{cabeza}</View>
      {children ? (
        <View style={styles.corte}>
          <View style={[styles.muesca, styles.izquierda, { backgroundColor: palette.papel, borderColor: palette.contorno }]} />
          <View style={[styles.perforado, { borderColor: palette.bordeFuerte }]} />
          <View style={[styles.muesca, styles.derecha, { backgroundColor: palette.papel, borderColor: palette.contorno }]} />
        </View>
      ) : null}
      {children ? <View style={styles.parte}>{children}</View> : null}
    </View>
  );
}

const MUESCA = spacing['5'];

const styles = StyleSheet.create({
  tiquete: { borderRadius: radius.lg, borderWidth: strokes.sticker, overflow: 'hidden' },
  parte: { padding: spacing['4'], gap: spacing['2'] },
  corte: { height: MUESCA, justifyContent: 'center' },
  perforado: { marginHorizontal: MUESCA, borderTopWidth: strokes.control, borderStyle: 'dashed' },
  muesca: {
    position: 'absolute',
    width: MUESCA,
    height: MUESCA,
    borderRadius: radius.pildora,
    borderWidth: strokes.sticker,
  },
  izquierda: { left: -MUESCA / 2 },
  derecha: { right: -MUESCA / 2 },
});
