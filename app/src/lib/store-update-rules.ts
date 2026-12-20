/**
 * When Kairo asks to be updated from Google Play. Pure and import-free so it runs under `node --test`
 * (see test/store-update-rules.test.ts); lib/store-update.ts talks to Play and the server.
 */

/** What Google Play's in-app update API reported (the fields Kairo reads). */
export type PlayUpdateInfo = {
  updateAvailable: boolean;
  updateInProgress?: boolean;
  /** The newer build's versionCode, as text. */
  storeVersion?: string | null;
  immediateAllowed?: boolean;
  flexibleAllowed?: boolean;
};

export type StoreUpdate =
  | { kind: 'none' }
  /** A newer build is on Play: a quiet banner, plus Play's own sheet once per version. */
  | { kind: 'soft'; version: number | null }
  /** This build is older than the server's minimum: a full-screen gate. `viaPlay` = Play's update screen works; else open the store page. */
  | { kind: 'force'; viaPlay: boolean };

/** Play's own update sheet is shown by itself once per new build, then again only after this long. */
export const SOFT_REPROMPT_MS = 3 * 24 * 60 * 60 * 1000;

const asBuild = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
};

/**
 * currentBuild: this phone's versionCode. minBuild: the server's oldest allowed build (0 or unknown =
 * nobody is forced). play: Play's answer, or null when Play could not be asked.
 */
export function decideStoreUpdate(currentBuild: unknown, minBuild: unknown, play: PlayUpdateInfo | null): StoreUpdate {
  const current = asBuild(currentBuild);
  if (current === null) return { kind: 'none' };
  const min = asBuild(minBuild);
  const playHasIt = !!play?.updateAvailable;
  if (min !== null && current < min) return { kind: 'force', viaPlay: playHasIt && play?.immediateAllowed !== false };
  if (!playHasIt) return { kind: 'none' };
  const version = asBuild(play?.storeVersion);
  // Play sometimes reports the build already installed (a stale cache): not an update.
  if (version !== null && version <= current) return { kind: 'none' };
  return { kind: 'soft', version };
}

/** Whether to open Play's update sheet by itself now (the banner on Quests always stays). */
export function shouldAutoPrompt(version: number | null, last: { version: number | null; at: number } | null, now: number): boolean {
  if (!last) return true;
  if (version !== null && version !== last.version) return true;
  return now - last.at >= SOFT_REPROMPT_MS;
}
