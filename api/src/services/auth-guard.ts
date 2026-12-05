import { and, count, desc, eq, gt, isNull, lt, sql } from 'drizzle-orm';

import { config } from '../config.js';
import { db } from '../db/client.js';
import { loginThrottle, passwordResets } from '../db/schema.js';
import { hmacHex, newResetCode, safeEqualHex } from '../lib/tokens.js';

const MIN = 60_000;

/** Reset codes: short-lived, one live code per account, a few wrong tries, limited sends. */
export const RESET = {
  TTL_MIN: 10,
  MAX_ATTEMPTS: 5,
  /** A new code can't be sent sooner than this after the last one. */
  COOLDOWN_MS: 60_000,
  PER_HOUR: 3,
  PER_DAY: 10,
};

/** Sign-in lockout: after LOCK_AFTER wrong passwords within an hour the address is paused, doubling each time. */
export const LOGIN = {
  LOCK_AFTER: 5,
  WINDOW_MS: 60 * MIN,
  FIRST_LOCK_MS: MIN,
  MAX_LOCK_MS: 30 * MIN,
};

const resetKey = hmacHex(config.JWT_SECRET, 'kairo/password-reset-code/v1');
const codeHash = (userId: string, code: string) => hmacHex(resetKey, `${userId}:${code}`);

/**
 * Make a new reset code for the account, retiring any earlier one, unless the account is in its resend
 * cooldown or over its hourly/daily sends. Returns the code to email, or null when nothing should be sent.
 * Runs under a row lock on the user so two taps at once can't both pass the limits.
 */
export async function issueResetCode(userId: string, now = new Date()): Promise<string | null> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select id from users where id = ${userId} for update`);
    const since = (ms: number) => and(eq(passwordResets.userId, userId), gt(passwordResets.createdAt, new Date(now.getTime() - ms)));
    const [hour] = await tx.select({ n: count() }).from(passwordResets).where(since(60 * MIN));
    const [day] = await tx.select({ n: count() }).from(passwordResets).where(since(24 * 60 * MIN));
    const [latest] = await tx.select({ at: passwordResets.createdAt }).from(passwordResets).where(eq(passwordResets.userId, userId)).orderBy(desc(passwordResets.createdAt)).limit(1);
    if ((hour?.n ?? 0) >= RESET.PER_HOUR || (day?.n ?? 0) >= RESET.PER_DAY) return null;
    if (latest && now.getTime() - latest.at.getTime() < RESET.COOLDOWN_MS) return null;

    const code = newResetCode();
    await tx.update(passwordResets).set({ usedAt: now }).where(and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt)));
    await tx.insert(passwordResets).values({ userId, codeHash: codeHash(userId, code), createdAt: now, expiresAt: new Date(now.getTime() + RESET.TTL_MIN * MIN) });
    return code;
  });
}

/**
 * Check a typed code. The try is counted before comparing (one atomic update), so parallel guesses
 * can't get past MAX_ATTEMPTS; a right code is spent in the same way so it works only once.
 * A code that runs out of tries stops working; the person asks for a new one.
 */
export async function consumeResetCode(userId: string, code: string): Promise<boolean> {
  const now = new Date();
  const [row] = await db
    .update(passwordResets)
    .set({ attempts: sql`${passwordResets.attempts} + 1` })
    .where(and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, now), lt(passwordResets.attempts, RESET.MAX_ATTEMPTS)))
    .returning({ id: passwordResets.id, codeHash: passwordResets.codeHash, attempts: passwordResets.attempts });
  if (!row) return false;
  if (!safeEqualHex(row.codeHash, codeHash(userId, code))) {
    if (row.attempts >= RESET.MAX_ATTEMPTS) await db.update(passwordResets).set({ usedAt: now }).where(eq(passwordResets.id, row.id));
    return false;
  }
  const spent = await db
    .update(passwordResets)
    .set({ usedAt: now })
    .where(and(eq(passwordResets.id, row.id), isNull(passwordResets.usedAt)))
    .returning({ id: passwordResets.id });
  return spent.length === 1;
}

/** Whole minutes left on a sign-in lock for this address, or 0 when it may try. */
export async function loginLockMinutes(email: string, now = Date.now()): Promise<number> {
  const row = await db.query.loginThrottle.findFirst({ where: eq(loginThrottle.email, email) });
  const until = row?.lockedUntil?.getTime() ?? 0;
  return until > now ? Math.ceil((until - now) / MIN) : 0;
}

/** Count a wrong password. From the LOCK_AFTER-th failure in the window, lock for 1, 2, 4... minutes (max 30). */
export async function recordLoginFailure(email: string): Promise<void> {
  const windowStart = new Date(Date.now() - LOGIN.WINDOW_MS);
  const [row] = await db
    .insert(loginThrottle)
    .values({ email, failures: 1, lastFailureAt: new Date() })
    .onConflictDoUpdate({
      target: loginThrottle.email,
      set: {
        failures: sql`case when ${loginThrottle.lastFailureAt} < ${windowStart} then 1 else ${loginThrottle.failures} + 1 end`,
        lastFailureAt: new Date(),
      },
    })
    .returning({ failures: loginThrottle.failures });
  const over = (row?.failures ?? 0) - LOGIN.LOCK_AFTER;
  if (over >= 0) {
    const ms = Math.min(LOGIN.FIRST_LOCK_MS * 2 ** Math.min(over, 10), LOGIN.MAX_LOCK_MS);
    await db.update(loginThrottle).set({ lockedUntil: new Date(Date.now() + ms) }).where(eq(loginThrottle.email, email));
  }
}

/** A good sign-in or a password reset clears the address's record. */
export async function clearLoginFailures(email: string): Promise<void> {
  await db.delete(loginThrottle).where(eq(loginThrottle.email, email));
}

/** Housekeeping: records with no failure for a day and no lock left. */
export async function pruneLoginThrottle(now = Date.now()) {
  const res = await db.delete(loginThrottle).where(lt(loginThrottle.lastFailureAt, new Date(now - 24 * 60 * MIN)));
  return res.rowCount ?? 0;
}
