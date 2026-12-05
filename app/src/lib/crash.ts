import { API_URL } from '@/lib/api';
import { updateLabel } from '@/lib/app-update';
import { flushStorage } from '@/lib/persist-storage';

type Report = { message: string; stack?: string; fatal?: boolean; where?: string };

let sent = 0;

/**
 * Send an error to Kairo's server log (POST /v1/client-errors). Best effort: never throws, at most
 * 10 reports per app run, and only the error text, stack, version and platform (no user content).
 */
export function reportError(e: unknown, extra: Omit<Report, 'message' | 'stack'> = {}) {
  if (sent >= 10 || __DEV__) return;
  sent++;
  const err = e instanceof Error ? e : new Error(String(e));
  const body: Report & { version: string; platform: string } = {
    message: `${err.name}: ${err.message}`.slice(0, 500),
    stack: err.stack?.slice(0, 4000),
    ...extra,
    version: updateLabel().slice(0, 120),
    platform: process.env.EXPO_OS ?? 'unknown',
  };
  fetch(`${API_URL}/v1/client-errors`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
}

let installed = false;

/** Catch errors nothing else caught (including fatal ones) and report them, then let React Native handle them as before. */
export function startCrashReports() {
  if (installed) return;
  installed = true;
  const g = globalThis as unknown as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } };
  const utils = g.ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((e, fatal) => {
    reportError(e, { fatal: !!fatal, where: 'global' });
    // A fatal error closes the app: keep the user's last changes first.
    if (fatal) {
      try {
        flushStorage();
      } catch {}
    }
    previous(e, fatal);
  });
}
