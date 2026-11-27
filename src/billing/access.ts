import { eq } from 'drizzle-orm';

import { config } from '../config.js';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';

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

export async function accessFor(userId: string): Promise<Access> {
  const u = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { plan: true, createdAt: true, proUntil: true, proStore: true },
  });
  if (!u) return { tier: 'free', trialEndsAt: new Date(0).toISOString(), proUntil: null, store: null };
  return accessOf(u);
}

/** Trial and Pro both get the Pro allowance. */
export const hasAi = (a: Access) => a.tier !== 'free';
