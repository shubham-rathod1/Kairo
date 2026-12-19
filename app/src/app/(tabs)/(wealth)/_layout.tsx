import { Stack } from 'expo-router';

import { stackOptions } from '@/components/stack-options';
import { useTheme } from '@/theme';

/** The tab's own screen is always under its logger, so leaving the logger lands here, never on an empty stack. */
export const unstable_settings = { initialRouteName: 'wealth' };

export default function Layout() {
  const c = useTheme();
  return (
    <Stack screenOptions={stackOptions(c)}>
      <Stack.Screen name="wealth" options={{ title: 'Wealth', headerShown: false }} />
      <Stack.Screen name="log-money" options={{ title: 'Add Transaction', presentation: 'modal' }} />
      <Stack.Screen name="basket" options={{ title: 'Basket' }} />
      <Stack.Screen name="basket-new" options={{ title: '', presentation: 'modal' }} />
    </Stack>
  );
}
