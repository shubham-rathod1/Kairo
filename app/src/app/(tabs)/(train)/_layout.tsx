import { Stack } from 'expo-router';

import { stackOptions } from '@/components/stack-options';
import { useTheme } from '@/theme';

/** The tab's own screen is always under its logger, so leaving the logger lands here, never on an empty stack. */
export const unstable_settings = { initialRouteName: 'train' };

export default function Layout() {
  const c = useTheme();
  return (
    <Stack screenOptions={stackOptions(c)}>
      <Stack.Screen name="train" options={{ title: 'Train', headerShown: false }} />
      <Stack.Screen name="log-workout" options={{ title: 'Log Workout', presentation: 'modal' }} />
      <Stack.Screen name="workout" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
      <Stack.Screen name="template" options={{ headerShown: false }} />
      <Stack.Screen name="split" options={{ title: '' }} />
      <Stack.Screen name="routine" options={{ title: '', presentation: 'modal' }} />
      <Stack.Screen name="exercise-pick" options={{ title: 'Add Exercise', presentation: 'modal' }} />
      <Stack.Screen name="history" options={{ title: 'History' }} />
    </Stack>
  );
}
