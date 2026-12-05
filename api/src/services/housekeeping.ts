import { lt } from 'drizzle-orm';

import { db } from '../db/client.js';
import { passwordResets, refreshTokens } from '../db/schema.js';
import { pruneLoginThrottle } from './auth-guard.js';

const DAY = 86_400_000;

/**
 * Every token refresh (about every 15 minutes of use) adds a refresh_tokens row and nothing removed
 * them, so the table grew forever. Rows 30 days past expiry can't sign anyone in and are only kept that
 * long so a leaked old token still trips reuse detection for a while. Reset codes live 10 minutes (rows kept a day so the per-day send limit can count them).
 */
export async function pruneExpired(now = Date.now()) {
  const tokens = await db.delete(refreshTokens).where(lt(refreshTokens.expiresAt, new Date(now - 30 * DAY)));
  const resets = await db.delete(passwordResets).where(lt(passwordResets.expiresAt, new Date(now - DAY)));
  const logins = await pruneLoginThrottle(now);
  return { tokens: tokens.rowCount ?? 0, resets: resets.rowCount ?? 0, logins };
}

/** Prune a minute after start, then every 6 hours. Timers don't keep the process alive. */
export function startHousekeeping(log: { info: (o: object, m: string) => void; error: (o: object, m: string) => void }) {
  const run = () =>
    pruneExpired()
      .then((n) => (n.tokens || n.resets || n.logins) && log.info(n, 'housekeeping: pruned expired rows'))
      .catch((err: Error) => log.error({ err: err.message }, 'housekeeping failed'));
  setTimeout(run, 60_000).unref();
  setInterval(run, 6 * 3_600_000).unref();
}
