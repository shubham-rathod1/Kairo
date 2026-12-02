import { eq } from 'drizzle-orm';

import { config } from '../config.js';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { refreshUser } from './revenuecat.js';

/**
 * Who gets AI:
 *   trial: the first AI_TRIAL_DAYS days of every account, full Pro allowance
 *   pro:   an active store subscription (pro_until in the future) or a manual grant (plan = 'pro')
 *   free:  everything else; the app works fully, AI features ask for Kairo Pro
 */
export type Tier = 'trial' | 'pro' | 'free';

export type Access = {
  tier: Tier;
  trialEndsAt: string;
  /** End of the paid period; null for a manual grant or no subscription. */
  proUntil: string | null;
  store: string | null;
};

type UserRow = Pick<typeof users.$inferSelect, 'plan' | 'createdAt' | 'proUntil' | 'proStore'>;

export function accessOf(u: UserRow, now = Date.now()): Access {
  const trialEnds = u.createdAt.getTime() + config.AI_TRIAL_DAYS * 86_400_000;
  const paid = u.proUntil && u.proUntil.getTime() > now;
  const tier: Tier = u.plan === 'pro' || paid ? 'pro' : now < trialEnds ? 'trial' : 'free';
  return {
    tier,
    trialEndsAt: new Date(trialEnds).toISOString(),
    proUntil: u.proUntil ? u.proUntil.toISOString() : null,
    store: u.proStore ?? null,
  };
}

const HOUR = 3_600_000;
/** When each user's subscription was last re-read from RevenueCat (per process; a restart just checks again). */
const lastCheck = new Map<string, number>();

/**
 * Should we re-read this subscriber from RevenueCat now? Only users who have (or had) a store
 * subscription. Every 12 hours while it runs, so refunds and revocations land within a day, and
 * every 10 minutes once the stored period has ended, so a renewal shows up without a webhook.
 */
export function needsCheck(u: Pick<UserRow, 'proUntil' | 'proStore'>, last: number | undefined, now = Date.now()): boolean {
  if (!u.proUntil && !u.proStore) return false;
  if (last === undefined) return true;
  const ended = !u.proUntil || u.proUntil.getTime() <= now;
  return now - last > (ended ? HOUR / 6 : 12 * HOUR);
}

const readUser = (userId: string) =>
  db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { plan: true, createdAt: true, proUntil: true, proStore: true },
  });

/**
 * The user's access. RevenueCat webhooks need a public HTTPS address with a trusted certificate,
 * which the IP-only server doesn't have, so renewals, expiries and refunds are also picked up here
 * by re-reading RevenueCat now and then. The webhook still works when a real address is added.
 */
export async function accessFor(userId: string): Promise<Access> {
  let u = await readUser(userId);
  if (!u) return { tier: 'free', trialEndsAt: new Date(0).toISOString(), proUntil: null, store: null };
  if (config.REVENUECAT_SECRET_KEY && needsCheck(u, lastCheck.get(userId))) {
    lastCheck.set(userId, Date.now());
    try {
      if (await refreshUser(userId)) u = (await readUser(userId)) ?? u;
    } catch {
      // RevenueCat down: keep what we stored, try again after the next interval.
    }
  }
  return accessOf(u);
}

/** Record a fresh read from RevenueCat (after a purchase sync), so accessFor does not repeat it at once. */
export const markChecked = (userId: string) => lastCheck.set(userId, Date.now());

/** Trial and Pro both get the Pro allowance. */
export const hasAi = (a: Access) => a.tier !== 'free';
