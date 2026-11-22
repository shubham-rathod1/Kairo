import { createMMKV } from 'react-native-mmkv';

/** Small key-value settings (theme, onboarding flag, last sync time). */
export const kv = createMMKV({ id: 'kairo' });

export const Keys = {
  onboarded: 'onboarded',
  lastSyncAt: 'lastSyncAt',
} as const;
