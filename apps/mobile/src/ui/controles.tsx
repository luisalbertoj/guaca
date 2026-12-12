// One file per icon: the package entry pulls in every icon (about 60% of the web bundle).
import type { IconProps } from 'phosphor-react-native';
import { Briefcase } from 'phosphor-react-native/src/icons/Briefcase';
import { Car } from 'phosphor-react-native/src/icons/Car';
import { Check } from 'phosphor-react-native/src/icons/Check';
import { ForkKnife } from 'phosphor-react-native/src/icons/ForkKnife';
import { GameController } from 'phosphor-react-native/src/icons/GameController';
import { House } from 'phosphor-react-native/src/icons/House';
import { Lightning } from 'phosphor-react-native/src/icons/Lightning';
import { Plus } from 'phosphor-react-native/src/icons/Plus';
import { ShoppingCart } from 'phosphor-react-native/src/icons/ShoppingCart';
import { Swap } from 'phosphor-react-native/src/icons/Swap';
import { Tag } from 'phosphor-react-native/src/icons/Tag';
import type { ComponentType, ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { Texto } from './Texto';
import { type ColorName, radius, shadows, sizes, spacing, strokes, typography } from './theme';
import { useColors, useThemeName } from './use-theme';

function useSombraSticker() {
  const s = shadows.sticker[useThemeName()];
  return { boxShadow: `${s.offsetX}px ${s.offsetY}px ${s.blur}px ${s.color}` };
}

/** Primary button: `lulo` fill, hard sticker shadow; pressing lowers it 4px and drops the shadow. */
export function BotonPrincipal({
  children,
  onPress,
  disabled,
  testID,
}: {
  children: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  const palette = useColors();
  const sombra = useSombraSticker();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.boton,
        { backgroundColor: palette.lulo, borderColor: palette.contorno, opacity: disabled ? 0.5 : 1 },
        pressed ? styles.presionado : sombra,
      ]}>
      <Texto variante="cuerpoFuerte" color="sobreColor">
        {children}
      </Texto>
    </Pressable>
  );
}

/** Secondary button: paper fill with the sticker outline, small hard shadow. */
export function BotonSecundario({
  children,
  onPress,
  disabled,
  testID,
}: {
  children: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  const palette = useColors();
  const s = shadows.stickerSm[useThemeName()];
  const sombra = { boxShadow: `${s.offsetX}px ${s.offsetY}px ${s.blur}px ${s.color}` };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.boton,
        { backgroundColor: palette.papelAlto, borderColor: palette.contorno, opacity: disabled ? 0.5 : 1 },
        pressed ? styles.presionadoSm : sombra,
      ]}>
      <Texto variante="cuerpoFuerte">{children}</Texto>
    </Pressable>
  );
}

/** Inline text action («Ver sesión», «Mostrar»). Underlined, so it is not told apart by color alone. */
export function Enlace({ children, onPress, testID }: { children: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} testID={testID} hitSlop={spacing['3']} style={styles.enlace}>
      <Texto variante="cuerpoFuerte" style={styles.subrayado}>
        {children}
      </Texto>
    </Pressable>
  );
}

/** Round «+» that opens «Nuevo movimiento». */
export function BotonMas({ onPress, etiqueta }: { onPress: () => void; etiqueta: string }) {
  const palette = useColors();
  const sombra = useSombraSticker();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      testID="boton-nuevo-movimiento"
      style={({ pressed }) => [
        styles.mas,
        { backgroundColor: palette.lulo, borderColor: palette.contorno },
        pressed ? styles.presionado : sombra,
      ]}>
      <Plus size={sizes.icono} weight="bold" color={palette.sobreColor} />
    </Pressable>
  );
}

/** Selectable pill. Selection shows a check and a stronger border, never color alone. */
export function Chip({
  children,
  seleccionado,
  onPress,
  testID,
}: {
  children: ReactNode;
  seleccionado: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const palette = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: seleccionado }}
      onPress={onPress}
      testID={testID}
      style={[
        styles.chip,
        seleccionado
          ? { backgroundColor: palette.luloSuave, borderColor: palette.contorno, borderWidth: strokes.sticker }
          : { backgroundColor: palette.papelAlto, borderColor: palette.bordeFuerte, borderWidth: strokes.control },
      ]}>
      {seleccionado ? <Check size={sizes.icono} weight="bold" color={palette.tinta} /> : null}
      <Texto variante={seleccionado ? 'cuerpoFuerte' : 'cuerpo'}>{children}</Texto>
    </Pressable>
  );
}

export function GrupoChips<T extends string>({
  opciones,
  valor,
  onChange,
  etiqueta,
}: {
  opciones: readonly { valor: T; texto: string }[];
  valor: T | null;
  onChange: (valor: T) => void;
  etiqueta: string;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={etiqueta} style={styles.chips}>
      {opciones.map((o) => (
        <Chip key={o.valor} seleccionado={o.valor === valor} onPress={() => onChange(o.valor)} testID={`chip-${o.texto}`}>
          {o.texto}
        </Chip>
      ))}
    </View>
  );
}

export function Campo({ etiqueta, ...props }: TextInputProps & { etiqueta: string }) {
  const palette = useColors();
  return (
    <View style={styles.campo}>
      <Texto variante="etiqueta" color="tintaSuave">
        {etiqueta}
      </Texto>
      <TextInput
        accessibilityLabel={etiqueta}
        placeholderTextColor={palette.tintaSuave}
        {...props}
        style={[
          typography.cuerpo,
          styles.input,
          { color: palette.tinta, borderColor: palette.bordeFuerte, backgroundColor: palette.papelAlto },
          props.style,
        ]}
      />
    </View>
  );
}

const ICONOS: Record<string, ComponentType<IconProps>> = {
  car: Car,
  'shopping-cart': ShoppingCart,
  'fork-knife': ForkKnife,
  lightning: Lightning,
  'game-controller': GameController,
  house: House,
  briefcase: Briefcase,
  swap: Swap,
};

const COLORES_DISCO: readonly ColorName[] = ['lulo', 'guayaba', 'limon', 'cielo', 'mandarina'];

/** Category disc: fruit fill, bold icon in `sobre-color`. */
export function Disco({ icono, color }: { icono: string; color: string }) {
  const palette = useColors();
  const Icono = ICONOS[icono] ?? Tag;
  const relleno = (COLORES_DISCO as readonly string[]).includes(color) ? palette[color as ColorName] : palette.borde;
  return (
    <View style={[styles.disco, { backgroundColor: relleno }]} accessibilityElementsHidden importantForAccessibility="no">
      <Icono size={sizes.icono} weight="bold" color={palette.sobreColor} />
    </View>
  );
}

const styles = StyleSheet.create({
  boton: {
    minHeight: sizes.botonAlto,
    borderRadius: radius.pildora,
    borderWidth: strokes.sticker,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing['6'],
  },
  // Pressing lowers the piece by the sticker shadow's height.
  presionado: { transform: [{ translateY: shadows.sticker.claro.offsetY }] },
  presionadoSm: { transform: [{ translateY: shadows.stickerSm.claro.offsetY }] },
  enlace: { alignSelf: 'flex-start', minHeight: sizes.toqueMin, justifyContent: 'center' },
  subrayado: { textDecorationLine: 'underline' },
  mas: {
    width: sizes.toqueMin,
    height: sizes.toqueMin,
    borderRadius: radius.pildora,
    borderWidth: strokes.sticker,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: sizes.toqueMin,
    borderRadius: radius.pildora,
    paddingHorizontal: spacing['4'],
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing['1'],
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing['2'] },
  campo: { gap: spacing['1'] },
  input: {
    minHeight: sizes.toqueMin,
    borderWidth: strokes.control,
    borderRadius: radius.md,
    paddingHorizontal: spacing['4'],
  },
  disco: {
    width: sizes.disco,
    height: sizes.disco,
    borderRadius: radius.pildora,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
