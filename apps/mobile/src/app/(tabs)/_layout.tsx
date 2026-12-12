import { Tabs } from 'expo-router';
import { House, ListBullets, Target, Wallet, type IconProps } from 'phosphor-react-native';
import type { ComponentType } from 'react';
import type { ColorValue } from 'react-native';

import { colors, sizes, typography } from '@/ui/theme';
import { useColors } from '@/ui/use-theme';

function icono(Icon: ComponentType<IconProps>) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return (
      <Icon size={sizes.icono} weight="bold" color={typeof color === 'string' ? color : undefined} />
    );
  };
}

export default function TabsLayout() {
  const palette = useColors();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // A cross-fade between tabs; the design line keeps fades even with «reducir movimiento».
        animation: 'fade',
        tabBarActiveTintColor: palette.lulo,
        // Text on emerald is always the fixed light paper tone (design line, «Color»).
        tabBarInactiveTintColor: colors.claro.papel,
        tabBarStyle: {
          backgroundColor: palette.esmeralda,
          borderTopWidth: 0,
          height: sizes.barraPestanas,
        },
        tabBarLabelStyle: { ...typography.etiqueta },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: icono(House) }} />
      <Tabs.Screen name="movimientos" options={{ title: 'Movs.', tabBarIcon: icono(ListBullets) }} />
      <Tabs.Screen name="presupuestos" options={{ title: 'Plan', tabBarIcon: icono(Target) }} />
      <Tabs.Screen name="cuentas" options={{ title: 'Cuentas', tabBarIcon: icono(Wallet) }} />
    </Tabs>
  );
}
