import { Stack } from 'expo-router';

import { stackOptions } from '@/components/stack-options';
import { useTheme } from '@/theme';

export default function Layout() {
  const c = useTheme();
  return (
    <Stack screenOptions={stackOptions(c)}>
      <Stack.Screen name="train" options={{ title: 'Train', headerShown: false }} />
      <Stack.Screen name="log-workout" options={{ title: 'Log workout', presentation: 'modal' }} />
    </Stack>
  );
}
