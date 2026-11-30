import { Appearance, Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kvStorage } from '@/lib/kv';

export type AppearancePref = 'system' | 'light' | 'dark';

type AppearanceState = {
  /** Light, dark, or follow the phone. Saved on this device only. */
  pref: AppearancePref;
  setPref: (pref: AppearancePref) => void;
};

/** Tells native UI (status bar, system dialogs, keyboard) which scheme to use. */
function applyNative(pref: AppearancePref) {
  if (Platform.OS === 'web') return;
  Appearance.setColorScheme(pref === 'system' ? 'unspecified' : pref);
}

export const useAppearance = create<AppearanceState>()(
  persist(
    (set) => ({
      pref: 'system',
      setPref: (pref) => {
        applyNative(pref);
        set({ pref });
      },
    }),
    {
      name: 'kairo-appearance',
      storage: createJSONStorage(() => kvStorage),
      version: 1,
      onRehydrateStorage: () => (state) => {
        if (state) applyNative(state.pref);
      },
    },
  ),
);
