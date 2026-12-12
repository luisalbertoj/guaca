import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Texto } from './Texto';
import { spacing } from './theme';
import { useColors } from './use-theme';

/** The web build has no desktop design yet: screens are centered at this width. */
export const ANCHO_MAXIMO_WEB = 480;

type Props = {
  titulo: string;
  antetitulo?: string;
  children?: ReactNode;
};

export function Pantalla({ titulo, antetitulo, children }: Props) {
  const palette = useColors();

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: palette.papel }]}>
      <ScrollView contentContainerStyle={styles.contenido}>
        <View style={styles.columna}>
          {antetitulo ? (
            <Texto variante="recibo" color="tintaSuave">
              {antetitulo}
            </Texto>
          ) : null}
          <Texto variante="tituloLg" accessibilityRole="header">
            {titulo}
          </Texto>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  contenido: {
    paddingHorizontal: spacing['5'],
    paddingVertical: spacing['6'],
    alignItems: 'center',
  },
  columna: {
    width: '100%',
    maxWidth: ANCHO_MAXIMO_WEB,
    gap: spacing['4'],
  },
});
