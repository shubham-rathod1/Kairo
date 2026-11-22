import { ChakraPetch_600SemiBold, ChakraPetch_700Bold, useFonts } from '@expo-google-fonts/chakra-petch';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

export default function RootLayout() {
  const light = useColorScheme() === 'light';
  const c = useTheme();
  const [loaded, error] = useFonts({ ChakraPetch_600SemiBold, ChakraPetch_700Bold });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  const nav = light ? DefaultTheme : DarkTheme;
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={{ ...nav, colors: { ...nav.colors, background: c.background, card: c.background, primary: c.primary, text: c.onSurface } }}>
        <StatusBar style={light ? 'dark' : 'light'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        </Stack>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
