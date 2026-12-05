import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { flushStorage } from '@/lib/persist-storage';

/**
 * Over-the-air updates. app.json checks on launch without waiting (fallbackToCacheTimeout 0), so a new
 * update only applies on the launch after it downloaded. To make one reopen enough, we also check when
 * the app comes to the foreground, and Quests shows "Update ready, tap to restart" once it is downloaded.
 */

export type UpdateStatus = 'idle' | 'checking' | 'none' | 'ready' | 'error' | 'unavailable';

type UpdateState = {
  status: UpdateStatus;
  /** Check, and download if there is a newer update. Resolves to the new status. */
  check: () => Promise<UpdateStatus>;
  restart: () => Promise<void>;
};

const enabled = Updates.isEnabled && !__DEV__;

export const useAppUpdate = create<UpdateState>()((set, get) => ({
  status: enabled ? 'idle' : 'unavailable',
  check: async () => {
    if (!enabled) return 'unavailable';
    if (get().status === 'checking' || get().status === 'ready') return get().status;
    set({ status: 'checking' });
    try {
      const res = await Updates.checkForUpdateAsync();
      if (!res.isAvailable) {
        set({ status: 'none' });
        return 'none';
      }
      await Updates.fetchUpdateAsync();
      set({ status: 'ready' });
      return 'ready';
    } catch {
      set({ status: 'error' });
      return 'error';
    }
  },
  restart: async () => {
    if (!enabled) return;
    // Saved changes wait a moment before they are written: write them before the app restarts.
    flushStorage();
    await Updates.reloadAsync();
  },
}));

/** What this phone is running, e.g. "1.0.0 · Update 01a21fd7 · preview · 28 Nov 2026" or "… · Built-in". */
export function updateLabel(): string {
  const version = Constants.expoConfig?.version ?? '';
  const build = !Updates.isEnabled ? 'Dev build' : Updates.isEmbeddedLaunch || !Updates.updateId ? 'Built-in' : `Update ${Updates.updateId.slice(0, 8)}`;
  const date = Updates.createdAt ? Updates.createdAt.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  return [version, build, Updates.channel, date].filter(Boolean).join(' · ');
}

let started = false;
let lastCheck = 0;

/** Check on every return to the foreground (at most every 10 minutes). */
export function startUpdateChecks() {
  if (started || !enabled) return;
  started = true;
  const run = () => {
    if (Date.now() - lastCheck < 10 * 60_000) return;
    lastCheck = Date.now();
    void useAppUpdate.getState().check();
  };
  run();
  AppState.addEventListener('change', (s) => {
    if (s === 'active') run();
  });
}
