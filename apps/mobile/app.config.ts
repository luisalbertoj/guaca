import type { ExpoConfig } from 'expo/config';

import tokens from '../../design/tokens.json';

/** Brand colors come from the design tokens, like everything else. */
function color(name: string, theme: 'claro' | 'oscuro' = 'claro'): string {
  const token = tokens.color.tokens.find((candidate) => candidate.name === name);
  if (!token) throw new Error(`Unknown color token ${name}`);
  return token.value[theme];
}

const config: ExpoConfig = {
  name: 'Guaca',
  slug: 'guaca',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'guaca',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: false,
  },
  android: {
    adaptiveIcon: {
      backgroundColor: color('esmeralda'),
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    // One web bundle: per-route chunks (the SDK 58 default) left a blank screen on the first visit to each tab.
    ['expo-router', { asyncRoutes: { web: false } }],
    'expo-sqlite',
    'expo-secure-store',
    [
      'expo-splash-screen',
      {
        backgroundColor: color('esmeralda'),
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
