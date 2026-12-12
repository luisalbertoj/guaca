import { router } from 'expo-router';
// One file per icon: the package entry pulls in every icon (about 60% of the web bundle).
import { X } from 'phosphor-react-native/src/icons/X';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ANCHO_MAXIMO_WEB } from './Pantalla';
import { Texto } from './Texto';
import { sizes, spacing } from './theme';
import { useColors } from './use-theme';

/** Closes the sheet; on a direct web load there is no history, so it goes to the given tab. */
function cerrar(destino: '/' | '/cuentas' | '/movimientos') {
  if (router.canGoBack()) router.back();
  else router.replace(destino);
}

/** Shell of a form opened as a modal sheet: title with a close button, scrollable column, safe areas. */
export function HojaFormulario({
  titulo,
  alCerrar = '/',
  children,
}: {
  titulo: string;
  alCerrar?: '/' | '/cuentas' | '/movimientos';
  children: ReactNode;
}) {
  const palette = useColors();
  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.fill, { backgroundColor: palette.papel }]}>
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        <View style={styles.columna}>
          <View style={styles.encabezado}>
            <Texto variante="tituloLg" accessibilityRole="header" style={styles.titulo}>
              {titulo}
            </Texto>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              onPress={() => cerrar(alCerrar)}
              hitSlop={spacing['2']}
              testID="cerrar-hoja"
              style={styles.cerrar}>
              <X size={sizes.icono} weight="bold" color={palette.tinta} />
            </Pressable>
          </View>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** A labeled group of fields inside a form. */
export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={styles.seccion}>
      <Texto variante="etiqueta" color="tintaSuave">
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

/** Form error, announced to screen readers. */
export function ErrorFormulario({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null;
  return (
    <Texto color="guayabaTexto" accessibilityRole="alert" testID="error-formulario">
      {mensaje}
    </Texto>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  contenido: { paddingHorizontal: spacing['5'], paddingVertical: spacing['6'], alignItems: 'center' },
  columna: { width: '100%', maxWidth: ANCHO_MAXIMO_WEB, gap: spacing['4'] },
  seccion: { gap: spacing['2'] },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: spacing['3'] },
  titulo: { flex: 1 },
  cerrar: { width: sizes.toqueMin, height: sizes.toqueMin, alignItems: 'center', justifyContent: 'center' },
});
