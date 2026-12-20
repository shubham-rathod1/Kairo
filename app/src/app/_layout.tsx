import { useFonts } from 'expo-font';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { stackOptions } from '@/components/stack-options';
import { Toast } from '@/components/toast';
import { UpdateGate } from '@/components/update-gate';
import { startUpdateChecks } from '@/lib/app-update';
import { startBilling, useBilling } from '@/lib/billing';
import { reportError, startCrashReports } from '@/lib/crash';
import { startReminders } from '@/lib/reminders';
import { startStoreUpdateChecks, useStoreUpdate } from '@/lib/store-update';
import { startSync, syncNow } from '@/lib/sync';
import { useDayClock } from '@/lib/use-day';
import { useAuth } from '@/store/auth';
import { useGame } from '@/store/game';
import { useJournal } from '@/store/journal';
import { useIsDark, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();
startCrashReports();
startSync();
startReminders();
startUpdateChecks();
startStoreUpdateChecks();

const queryClient = new QueryClient();

/** A screen that failed to draw: report it and offer a retry instead of a blank or red screen. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const c = useTheme();
  useEffect(() => reportError(error, { where: 'screen' }), [error]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32, backgroundColor: c.background }}>
      <AppText variant="headline" style={{ textAlign: 'center' }}>
        Something went wrong
      </AppText>
      <AppText color="onSurfaceVariant" style={{ textAlign: 'center' }}>
        Your progress is safe. We&apos;ve been told about this. Try again, and if it keeps happening, restart Kairo.
      </AppText>
      <Button label="Try again" onPress={() => void retry()} />
    </View>
  );
}

export default function RootLayout() {
  const light = !useIsDark();
  const c = useTheme();
  useDayClock();
  const [fontsLoaded, fontError] = useFonts({
    Sora_600SemiBold: require('../../assets/fonts/Sora_600SemiBold.ttf'),
    Sora_700Bold: require('../../assets/fonts/Sora_700Bold.ttf'),
    Inter_400Regular: require('../../assets/fonts/Inter_400Regular.ttf'),
    Inter_500Medium: require('../../assets/fonts/Inter_500Medium.ttf'),
    Inter_600SemiBold: require('../../assets/fonts/Inter_600SemiBold.ttf'),
    Inter_700Bold: require('../../assets/fonts/Inter_700Bold.ttf'),
  });
  const status = useAuth((s) => s.status);
  const mustUpdate = useStoreUpdate((s) => s.update.kind === 'force');
  const userId = useAuth((s) => s.user?.id);

  useEffect(() => {
    if (!userId) return;
    void startBilling(userId);
    void useBilling.getState().refresh();
  }, [userId]);
  const hasPlan = useGame((s) => s.profile !== null && s.plan !== null && s.introSeen);

  useEffect(() => {
    useAuth
      .getState()
      .bootstrap()
      .then(() => syncNow())
      .then(() => useJournal.getState().refresh());
  }, []);

  const ready = (fontsLoaded || fontError) && status !== 'loading';
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  const signedIn = status === 'signedIn';
  const nav = light ? DefaultTheme : DarkTheme;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={{ ...nav, colors: { ...nav.colors, background: c.background, card: c.background, primary: c.primary, text: c.onSurface } }}>
        <StatusBar style={light ? 'dark' : 'light'} />
        {mustUpdate ? (
          <UpdateGate />
        ) : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }}>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn && !hasPlan}>
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          </Stack.Protected>
          <Stack.Protected guard={signedIn && hasPlan}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="quest-edit" options={{ ...stackOptions(c), headerShown: true, title: '', presentation: 'modal' }} />
            <Stack.Screen name="quest-picture" options={{ ...stackOptions(c), headerShown: true, title: 'Choose Picture', presentation: 'modal' }} />
            <Stack.Screen name="quest-list" options={{ ...stackOptions(c), headerShown: true, title: 'Quests' }} />
            <Stack.Screen name="my-items" options={{ ...stackOptions(c), headerShown: true, title: 'Quick Picks' }} />
            <Stack.Screen name="my-item" options={{ ...stackOptions(c), headerShown: true, title: '', presentation: 'modal' }} />
            <Stack.Screen name="money-setup" options={{ ...stackOptions(c), headerShown: true, title: '', presentation: 'modal' }} />
            <Stack.Screen name="bill-edit" options={{ ...stackOptions(c), headerShown: true, title: '', presentation: 'modal' }} />
            <Stack.Screen name="reports" options={{ ...stackOptions(c), headerShown: true, title: 'Reports' }} />
            <Stack.Screen name="plan/index" options={{ ...stackOptions(c), headerShown: true, title: 'Edit My Plan' }} />
            <Stack.Screen name="plan/[section]" options={{ ...stackOptions(c), headerShown: true, title: '' }} />
            <Stack.Screen name="account/settings" options={{ ...stackOptions(c), headerShown: true, title: 'Settings' }} />
            <Stack.Screen name="account/password" options={{ ...stackOptions(c), headerShown: true, title: 'Change Password', presentation: 'modal' }} />
            <Stack.Screen name="account/reminders" options={{ ...stackOptions(c), headerShown: true, title: 'Reminders', presentation: 'modal' }} />
            <Stack.Screen name="account/delete" options={{ ...stackOptions(c), headerShown: true, title: 'Delete Account', presentation: 'modal' }} />
            <Stack.Screen name="journal/new" options={{ ...stackOptions(c), headerShown: true, title: 'Daily Log', presentation: 'modal' }} />
            <Stack.Screen name="journal/[id]" options={{ ...stackOptions(c), headerShown: true, title: 'Journal' }} />
            <Stack.Screen name="journal/index" options={{ ...stackOptions(c), headerShown: true, title: 'Journal' }} />
            <Stack.Screen name="chat" options={{ ...stackOptions(c), headerShown: true, title: 'Kairo' }} />
            <Stack.Screen name="pro" options={{ ...stackOptions(c), headerShown: true, title: 'Kairo Pro', presentation: 'modal' }} />
          </Stack.Protected>
          {/* Legal pages open from Sign up, Settings and Kairo Pro, so they sit outside the guards. Keep this
              last: when a guard flips, the router lands on the first screen it may show. */}
          <Stack.Screen name="legal/[doc]" options={{ ...stackOptions(c), headerShown: true, title: '' }} />
        </Stack>
        )}
        <Toast />
      </ThemeProvider>
    </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
