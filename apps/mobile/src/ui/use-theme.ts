import { useColorScheme } from 'react-native';

import { colors, type ThemeName } from './theme';

export function useThemeName(): ThemeName {
  return useColorScheme() === 'dark' ? 'oscuro' : 'claro';
}

export function useColors() {
  return colors[useThemeName()];
}
