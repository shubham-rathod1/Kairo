import { Stack } from 'expo-router';

import { stackOptions } from '@/components/stack-options';
import { useTheme } from '@/theme';

/** The tab's own screen is always under its logger, so leaving the logger lands here, never on an empty stack. */
export const unstable_settings = { initialRouteName: 'fuel' };

export default function Layout() {
  const c = useTheme();
  return (
    <Stack screenOptions={stackOptions(c)}>
      <Stack.Screen name="fuel" options={{ title: 'Fuel', headerShown: false }} />
      <Stack.Screen name="log-meal" options={{ title: 'Log Meal', presentation: 'modal' }} />
    </Stack>
  );
}
