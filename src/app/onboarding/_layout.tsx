import { Stack } from 'expo-router';

import { stackOptions } from '@/components/stack-options';
import { useTheme } from '@/theme';

export const unstable_settings = { initialRouteName: 'identity' };

export default function OnboardingLayout() {
  const c = useTheme();
  return (
    <Stack screenOptions={{ ...stackOptions(c), title: '', headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="identity" />
      <Stack.Screen name="money" />
      <Stack.Screen name="body" />
      <Stack.Screen name="diet" />
      <Stack.Screen name="habits" />
      <Stack.Screen name="dreams" />
      <Stack.Screen name="reveal" options={{ headerShown: false, gestureEnabled: false }} />
    </Stack>
  );
}
