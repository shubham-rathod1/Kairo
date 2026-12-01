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
      // Light by default (the photo theme is designed light-first); Settings > Appearance changes it.
      pref: 'light',
      setPref: (pref) => {
        applyNative(pref);
        set({ pref });
      },
    }),
    {
      name: 'kairo-appearance',
      storage: createJSONStorage(() => kvStorage),
      version: 2,
      // v1 defaulted to "system". Move those to the new light default once; a real Light/Dark pick stays.
      migrate: (persisted, version) => {
        const st = (persisted ?? {}) as { pref?: AppearancePref };
        if (version < 2 && (!st.pref || st.pref === 'system')) return { ...st, pref: 'light' as const } as AppearanceState;
        return st as AppearanceState;
      },
      onRehydrateStorage: () => (state) => {
        if (state) applyNative(state.pref);
      },
    },
  ),
);
