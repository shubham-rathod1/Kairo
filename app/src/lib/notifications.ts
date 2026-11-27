import Constants, { ExecutionEnvironment } from 'expo-constants';

type NotificationsModule = typeof import('expo-notifications');

/**
 * expo-notifications throws at import time inside Expo Go on Android (removed in SDK 53),
 * which would take down every route that imports it. Load it lazily and report null there,
 * so the app runs in Expo Go with reminders switched off and works fully in real builds.
 */
export const notificationsSupported =
  process.env.EXPO_OS !== 'web' &&
  !(process.env.EXPO_OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient);

let cached: NotificationsModule | null | undefined;

export function getNotifications(): NotificationsModule | null {
  if (cached !== undefined) return cached;
  if (!notificationsSupported) return (cached = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- must not load in Expo Go on Android
    cached = require('expo-notifications') as NotificationsModule;
  } catch {
    cached = null;
  }
  return cached;
}
