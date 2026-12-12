import { Text, type TextProps } from 'react-native';

import { typography, type ColorName, type TypographyName } from './theme';
import { useColors } from './use-theme';

type Props = TextProps & {
  variante?: TypographyName;
  color?: ColorName;
};

/** Text styled only from design tokens. `recibo` is always upper case, per the design line. */
export function Texto({ variante = 'cuerpo', color = 'tinta', style, children, ...props }: Props) {
  const palette = useColors();
  const isReceipt = variante === 'recibo';

  return (
    <Text
      {...props}
      numberOfLines={isReceipt ? 1 : props.numberOfLines}
      maxFontSizeMultiplier={1.3}
      style={[
        typography[variante],
        { color: palette[color] },
        isReceipt && { textTransform: 'uppercase' },
        style,
      ]}>
      {children}
    </Text>
  );
}
