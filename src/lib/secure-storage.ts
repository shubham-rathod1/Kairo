import * as SecureStore from 'expo-secure-store';

/** Refresh token lives in the Android Keystore / iOS Keychain, never in plain storage. */
const KEY = 'kairo.refreshToken';

export const secureStorage = {
  getRefreshToken: () => SecureStore.getItemAsync(KEY),
  setRefreshToken: (t: string) => SecureStore.setItemAsync(KEY, t),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
