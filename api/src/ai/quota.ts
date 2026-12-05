import { hasAi, type Access } from '../billing/access.js';
import { config } from '../config.js';
import { aiConfigured } from './providers.js';
import { callsSince, monthSpendUsd, type AiJob } from './usage.js';

type RuleTier = 'free' | 'pro';
type Window = 'day' | 'week' | 'month';
type Rule = { limit: number; window: Window };

const WINDOW_MS: Record<Window, number> = { day: 86_400_000, week: 7 * 86_400_000, month: 30 * 86_400_000 };

/**
 * What each tier gets, per job, over a rolling window. AI is a Pro feature: every new account gets the
 * Pro allowance free for the trial, then needs Kairo Pro. The caps stop any one user running up a bill.
 */
export const QUOTAS: Record<'journal' | 'coach' | 'refresh' | 'money' | 'report' | 'food', Record<RuleTier, Rule>> = {
  journal: { free: { limit: 0, window: 'day' }, pro: { limit: 5, window: 'day' } },
  coach: { free: { limit: 0, window: 'day' }, pro: { limit: 30, window: 'day' } },
  refresh: { free: { limit: 0, window: 'day' }, pro: { limit: 2, window: 'week' } },
  money: { free: { limit: 0, window: 'day' }, pro: { limit: 3, window: 'day' } },
  report: { free: { limit: 0, window: 'day' }, pro: { limit: 3, window: 'day' } },
  /** Meal estimates the table could not answer. Free gets them too while FOOD_ESTIMATE_PRO is off. */
  food: { free: { limit: 15, window: 'day' }, pro: { limit: 40, window: 'day' } },
};

export type QuotaState = { limit: number; used: number; remaining: number; window: Window; resetsAt: string | null };

export async function quotaFor(userId: string, access: Access, job: keyof typeof QUOTAS): Promise<QuotaState> {
  const rule = QUOTAS[job][hasAi(access) ? 'pro' : 'free'];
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

export type GateResult = { ok: true } | { ok: false; reason: 'off' | 'no-key' | 'budget' | 'subscription' | 'quota' };

/** Can this user run this AI job right now? Checks the switch, the key, the subscription, the monthly budget, then the quota. */
export async function aiGate(opts: { job: AiJob; access?: Access; quota?: QuotaState; enabled?: boolean; keyed?: boolean }): Promise<GateResult> {
  if (opts.enabled === false) return { ok: false, reason: 'off' };
  if (opts.access && !hasAi(opts.access)) return { ok: false, reason: 'subscription' };
  if (!(opts.keyed ?? aiConfigured(opts.job))) return { ok: false, reason: 'no-key' };
  if ((await monthSpendUsd()) >= config.AI_MONTHLY_BUDGET_USD) return { ok: false, reason: 'budget' };
  if (opts.quota && opts.quota.remaining <= 0) return { ok: false, reason: 'quota' };
  return { ok: true };
}
