import * as Application from 'expo-application';
import { AppState, Linking, Platform } from 'react-native';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { API_URL } from '@/lib/api';
import { flushStorage, persistStorage } from '@/lib/persist-storage';
import { decideStoreUpdate, shouldAutoPrompt, type PlayUpdateInfo, type StoreUpdate } from '@/lib/store-update-rules';

/**
 * New Play builds (native changes, which an over-the-air update can't carry). Google Play's in-app update
 * API is asked on launch and on every return to the app (at most every 30 minutes):
 *   - a newer build on Play: a banner on Quests, and Play's own "Update available" sheet once per build
 *     (the flexible flow: it downloads in the background, then Kairo restarts into it);
 *   - this build older than the server's minimum (GET /v1/app-config, ANDROID_MIN_BUILD): a full-screen
 *     gate with Play's immediate update, or the store page when Play can't run it.
 * Only the Play app (com.nitara.kairo) on Android. Kairo Dev, web and dev builds skip all of it quietly.
 */

const PLAY_PACKAGE = 'com.nitara.kairo';
const enabled = Platform.OS === 'android' && !__DEV__ && Application.applicationId === PLAY_PACKAGE;

type InAppUpdates = typeof import('expo-in-app-updates');
let native: InAppUpdates | null | undefined;
/** Loaded only where it is used: there is no native module on web or in Expo Go. */
function playUpdates(): InAppUpdates | null {
  if (native === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      native = require('expo-in-app-updates') as InAppUpdates;
      // Flexible updates install (and restart the app) as soon as they finish: save pending changes first.
      native.addUpdateListener('updateStart', () => flushStorage());
      native.addUpdateListener('updateDownloaded', () => flushStorage());
    } catch {
      native = null;
    }
  }
  return native;
}

async function minBuild(): Promise<number | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}/v1/app-config`, { signal: abort.signal });
    if (!res.ok) return null;
    const body = (await res.json()) as { android?: { minBuild?: unknown } };
    return typeof body.android?.minBuild === 'number' ? body.android.minBuild : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

type StoreUpdateState = {
  update: StoreUpdate;
  /** The last time Play's sheet opened by itself, and for which build. Persisted. */
  lastPrompt: { version: number | null; at: number } | null;
  check: () => Promise<void>;
  /** Banner or gate button: Play's flexible (soft) or immediate (forced) flow, else the store page. */
  start: () => Promise<void>;
};

const storePage = () =>
  Linking.openURL(`market://details?id=${PLAY_PACKAGE}`).catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${PLAY_PACKAGE}`).catch(() => {}));

export const useStoreUpdate = create<StoreUpdateState>()(
  persist(
    (set, get) => ({
      update: { kind: 'none' },
      lastPrompt: null,
      check: async () => {
        if (!enabled) return;
        const play = playUpdates();
        const [min, info] = await Promise.all([
          minBuild(),
          play ? (play.checkForUpdate() as Promise<PlayUpdateInfo>).catch(() => null) : Promise.resolve(null),
        ]);
        // Server unreachable: keep a gate that is already up rather than drop it on a bad connection.
        const keepForce = min === null && get().update.kind === 'force';
        const update = keepForce ? get().update : decideStoreUpdate(Application.nativeBuildVersion, min, info);
        set({ update });
        if (update.kind === 'force' && update.viaPlay) {
          await play?.startUpdate(true).catch(() => false);
        } else if (update.kind === 'soft' && shouldAutoPrompt(update.version, get().lastPrompt, Date.now())) {
          set({ lastPrompt: { version: update.version, at: Date.now() } });
          await play?.startUpdate(false).catch(() => false);
        }
      },
      start: async () => {
        const { update } = get();
        if (update.kind === 'none') return;
        const play = playUpdates();
        const viaPlay = update.kind === 'soft' || update.viaPlay;
        const started = viaPlay && play ? await play.startUpdate(update.kind === 'force').catch(() => false) : false;
        if (!started) await storePage();
      },
    }),
    { name: 'kairo-store-update', storage: persistStorage(), version: 1, partialize: (s) => ({ lastPrompt: s.lastPrompt }) },
  ),
);

let started = false;
let lastCheck = 0;

/** Check on launch and on every return to the foreground (at most every 30 minutes, always while forced). */
export function startStoreUpdateChecks() {
  if (started || !enabled) return;
  started = true;
  const run = () => {
    const forced = useStoreUpdate.getState().update.kind === 'force';
    if (!forced && Date.now() - lastCheck < 30 * 60_000) return;
    lastCheck = Date.now();
    void useStoreUpdate.getState().check();
  };
  // After saved state has loaded, so lastPrompt is known.
  const go = () => (useStoreUpdate.persist.hasHydrated() ? run() : useStoreUpdate.persist.onFinishHydration(run));
  go();
  AppState.addEventListener('change', (s) => {
    if (s === 'active') run();
  });
}
