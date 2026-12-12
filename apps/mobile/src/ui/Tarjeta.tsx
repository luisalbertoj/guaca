import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, spacing } from './theme';
import { useColors } from './use-theme';

/** Flat card: separated from the paper by color, never by a soft shadow. */
export function Tarjeta({ children }: { children: ReactNode }) {
  const palette = useColors();
  return <View style={[styles.tarjeta, { backgroundColor: palette.papelAlto }]}>{children}</View>;
}

const styles = StyleSheet.create({
  tarjeta: {
    borderRadius: radius.lg,
    padding: spacing['4'],
    gap: spacing['2'],
  },
});
