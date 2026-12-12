import { router } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDb } from '@/db/BaseLocal';
import { saveMovement } from '@/db/repository';
import { useCuentas, useDatosLocales } from '@/features/accounts/use-cuentas';
import { formatMoney } from '@/features/money/money';
import { type Formulario, armarMovimiento, formularioInicial } from '@/features/transactions/formulario';
import type { MovementKind } from '@/features/transactions/ledger';
import { hoyLocal } from '@/features/transactions/lista';
import { BotonPrincipal, Campo, GrupoChips } from '@/ui/controles';
import { ANCHO_MAXIMO_WEB } from '@/ui/Pantalla';
import { Texto } from '@/ui/Texto';
import { radius, spacing, strokes, typography } from '@/ui/theme';
import { useColors } from '@/ui/use-theme';

const TIPOS: readonly { valor: MovementKind; texto: string }[] = [
  { valor: 'gasto', texto: 'Gasto' },
  { valor: 'ingreso', texto: 'Ingreso' },
  { valor: 'traslado', texto: 'Traslado' },
];

const SIGNO: Record<MovementKind, string> = { gasto: '−', ingreso: '+', traslado: '' };

export default function NuevoMovimiento() {
  const db = useDb();
  const palette = useColors();
  const { categorias } = useDatosLocales();
  const { cuentas } = useCuentas();
  const [form, setForm] = useState<Formulario>(() => formularioInicial(hoyLocal()));
  const [error, setError] = useState<string | null>(null);

  const cambiar = (cambios: Partial<Formulario>) => {
    setForm((f) => ({ ...f, ...cambios }));
    setError(null);
  };

  const opcionesCuenta = useMemo(
    () => cuentas.map((c) => ({ valor: c.id, texto: `${c.name} · ${formatMoney(c.saldo)}` })),
    [cuentas],
  );
  const opcionesCategoria = useMemo(
    () =>
      categorias
        .filter((c) => c.kind === (form.tipo === 'ingreso' ? 'ingreso' : 'gasto'))
        .map((c) => ({ valor: c.id, texto: c.name })),
    [categorias, form.tipo],
  );
  const moneda = cuentas.find((c) => c.id === (form.tipo === 'traslado' ? form.origenId : form.cuentaId))?.currency ?? 'COP';

  const guardar = () => {
    const resultado = armarMovimiento(form, cuentas, categorias);
    if (!resultado.ok) {
      setError(resultado.error);
      return;
    }
    try {
      saveMovement(db, resultado.movimiento);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos guardar el movimiento');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/movimientos');
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.fill, { backgroundColor: palette.papel }]}>
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        <View style={styles.columna}>
          <Texto variante="tituloLg" accessibilityRole="header">
            Nuevo movimiento
          </Texto>

          <GrupoChips
            etiqueta="Tipo de movimiento"
            opciones={TIPOS}
            valor={form.tipo}
            onChange={(tipo) => cambiar({ tipo, categoriaId: null })}
          />

          <View style={styles.monto}>
            <Texto variante="etiqueta" color="tintaSuave">
              Monto en {moneda}
            </Texto>
            <View style={styles.filaMonto}>
              <Texto variante="montoLg" accessibilityElementsHidden importantForAccessibility="no">
                {SIGNO[form.tipo]}$
              </Texto>
              <TextInput
                accessibilityLabel={`Monto en ${moneda}`}
                value={form.monto}
                onChangeText={(monto) => cambiar({ monto })}
                placeholder="0"
                placeholderTextColor={palette.tintaSuave}
                keyboardType="decimal-pad"
                inputMode="decimal"
                autoFocus
                testID="monto"
                style={[typography.montoLg, styles.inputMonto, { color: palette.tinta, borderColor: palette.bordeFuerte }]}
              />
            </View>
          </View>

          {form.tipo === 'traslado' ? (
            <>
              <Seccion titulo="Sale de">
                <GrupoChips etiqueta="Cuenta de origen" opciones={opcionesCuenta} valor={form.origenId} onChange={(origenId) => cambiar({ origenId })} />
              </Seccion>
              <Seccion titulo="Entra a">
                <GrupoChips etiqueta="Cuenta de destino" opciones={opcionesCuenta} valor={form.destinoId} onChange={(destinoId) => cambiar({ destinoId })} />
              </Seccion>
            </>
          ) : (
            <>
              <Seccion titulo="Categoría">
                <GrupoChips etiqueta="Categoría" opciones={opcionesCategoria} valor={form.categoriaId} onChange={(categoriaId) => cambiar({ categoriaId })} />
              </Seccion>
              <Seccion titulo="Cuenta">
                <GrupoChips etiqueta="Cuenta" opciones={opcionesCuenta} valor={form.cuentaId} onChange={(cuentaId) => cambiar({ cuentaId })} />
              </Seccion>
            </>
          )}

          <Campo etiqueta="Fecha (AAAA-MM-DD)" value={form.fecha} onChangeText={(fecha) => cambiar({ fecha })} inputMode="numeric" testID="fecha" />
          <Campo etiqueta="Descripción" placeholder="Opcional" value={form.descripcion} onChangeText={(descripcion) => cambiar({ descripcion })} testID="descripcion" />
          <Campo etiqueta="Nota" placeholder="Opcional" value={form.nota} onChangeText={(nota) => cambiar({ nota })} multiline />

          <Texto variante="nota" color="tintaSuave">
            Se guarda en tu teléfono. Se sincroniza al tener señal.
          </Texto>
          {error ? (
            <Texto color="guayabaTexto" accessibilityRole="alert" testID="error-formulario">
              {error}
            </Texto>
          ) : null}
          <BotonPrincipal onPress={guardar} testID="guardar-movimiento">
            Guardar movimiento
          </BotonPrincipal>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={styles.seccion}>
      <Texto variante="etiqueta" color="tintaSuave">
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  contenido: { paddingHorizontal: spacing['5'], paddingVertical: spacing['6'], alignItems: 'center' },
  columna: { width: '100%', maxWidth: ANCHO_MAXIMO_WEB, gap: spacing['4'] },
  monto: { gap: spacing['1'] },
  filaMonto: { flexDirection: 'row', alignItems: 'center', gap: spacing['2'] },
  inputMonto: { flex: 1, minWidth: 0, borderBottomWidth: strokes.control, borderRadius: radius.sm, paddingVertical: spacing['1'] },
  seccion: { gap: spacing['2'] },
});
