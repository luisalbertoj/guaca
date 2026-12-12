import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { BaseLocal } from '@/db/BaseLocal';
import { MotorSincronizacion } from '@/features/sync/MotorSincronizacion';
import { fonts } from '@/ui/fonts';
import { useThemeName } from '@/ui/use-theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts(fonts);
  const theme = useThemeName();

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return null;
  }

  return (
    <BaseLocal>
      <StatusBar style={theme === 'oscuro' ? 'light' : 'dark'} />
      <MotorSincronizacion />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="movimiento/nuevo" options={{ presentation: 'modal' }} />
        <Stack.Screen name="cuenta/nueva" options={{ presentation: 'modal' }} />
        <Stack.Screen name="sesion/entrar" options={{ presentation: 'modal' }} />
        <Stack.Screen name="sesion/index" options={{ presentation: 'modal' }} />
      </Stack>
    </BaseLocal>
  );
}
