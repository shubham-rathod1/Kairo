import { Stack } from 'expo-router';

import { stackOptions } from '@/components/stack-options';
import { useTheme } from '@/theme';

export default function OnboardingLayout() {
  const c = useTheme();
  return (
    <Stack screenOptions={{ ...stackOptions(c), title: '', headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="reveal" options={{ headerShown: false, gestureEnabled: false }} />
    </Stack>
  );
}
