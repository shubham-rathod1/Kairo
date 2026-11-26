import { eq } from 'drizzle-orm';

import { config } from '../config.js';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { aiConfigured } from './providers.js';
import { callsSince, monthSpendUsd, type AiJob } from './usage.js';

export type Tier = 'free' | 'pro';
type Window = 'day' | 'week' | 'month';
type Rule = { limit: number; window: Window };

const WINDOW_MS: Record<Window, number> = { day: 86_400_000, week: 7 * 86_400_000, month: 30 * 86_400_000 };

/**
 * What each tier gets, per job, over a rolling window. The numbers are the business model:
 * free gets a taste, Pro gets daily use, and nobody can run up an unbounded bill.
 */
export const QUOTAS: Record<'journal' | 'coach' | 'refresh', Record<Tier, Rule>> = {
  journal: { free: { limit: 2, window: 'week' }, pro: { limit: 5, window: 'day' } },
  coach: { free: { limit: 3, window: 'week' }, pro: { limit: 10, window: 'day' } },
  refresh: { free: { limit: 1, window: 'month' }, pro: { limit: 2, window: 'week' } },
};

export type QuotaState = { limit: number; used: number; remaining: number; window: Window; resetsAt: string | null };

export async function tierOf(userId: string): Promise<Tier> {
  const u = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { plan: true } });
  return u?.plan === 'pro' ? 'pro' : 'free';
}

export async function quotaFor(userId: string, tier: Tier, job: keyof typeof QUOTAS): Promise<QuotaState> {
  const rule = QUOTAS[job][tier];
  const { used, oldest } = await callsSince(userId, job, new Date(Date.now() - WINDOW_MS[rule.window]));
  const remaining = Math.max(0, rule.limit - used);
  return {
    limit: rule.limit,
    used,
    remaining,
    window: rule.window,
    resetsAt: remaining === 0 && oldest ? new Date(oldest.getTime() + WINDOW_MS[rule.window]).toISOString() : null,
  };
}

export type GateResult = { ok: true } | { ok: false; reason: 'off' | 'no-key' | 'budget' | 'quota' };

/** Can this user run this AI job right now? Checks the switch, the key, the monthly budget, then the quota. */
export async function aiGate(opts: { job: AiJob; quota?: QuotaState; enabled?: boolean; keyed?: boolean }): Promise<GateResult> {
  if (opts.enabled === false) return { ok: false, reason: 'off' };
  if (!(opts.keyed ?? aiConfigured())) return { ok: false, reason: 'no-key' };
  if ((await monthSpendUsd()) >= config.AI_MONTHLY_BUDGET_USD) return { ok: false, reason: 'budget' };
  if (opts.quota && opts.quota.remaining <= 0) return { ok: false, reason: 'quota' };
  return { ok: true };
}
