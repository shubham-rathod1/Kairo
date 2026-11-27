import { Stack } from 'expo-router';

import { stackOptions } from '@/components/stack-options';
import { useTheme } from '@/theme';

export default function Layout() {
  const c = useTheme();
  return (
    <Stack screenOptions={stackOptions(c)}>
      <Stack.Screen name="fuel" options={{ title: 'Fuel', headerShown: false }} />
      <Stack.Screen name="log-meal" options={{ title: 'Log meal', presentation: 'modal' }} />
    </Stack>
  );
}
