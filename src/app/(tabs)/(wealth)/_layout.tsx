import { Stack } from 'expo-router';

import { stackOptions } from '@/components/stack-options';
import { useTheme } from '@/theme';

export default function Layout() {
  const c = useTheme();
  return (
    <Stack screenOptions={stackOptions(c)}>
      <Stack.Screen name="wealth" options={{ title: 'Wealth', headerShown: false }} />
      <Stack.Screen name="log-money" options={{ title: 'Add transaction', presentation: 'modal' }} />
    </Stack>
  );
}
