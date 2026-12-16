import { hasAi, type Access } from '../billing/access.js';
import { config } from '../config.js';
import { aiConfigured } from './providers.js';
import { callsSince, monthSpendUsd, type AiJob } from './usage.js';

type RuleTier = 'free' | 'pro';
type Window = 'day' | 'week' | 'month';
/** cap: a second, longer limit on top (fair use), e.g. 20 a day but no more than 400 a month. */
type Rule = { limit: number; window: Window; cap?: { limit: number; window: Window } };

const WINDOW_MS: Record<Window, number> = { day: 86_400_000, week: 7 * 86_400_000, month: 30 * 86_400_000 };

/**
 * What each tier gets, per job, over a rolling window (Dec 2026 plan, Groq only). Every new account
 * gets the Pro allowance free for the 7-day trial. Free keeps a small taste of chat and meal estimates;
 * the rest of the AI is Pro. Kept low on purpose: Groq's free tier is about 100 calls a day per model
 * for the whole app, and on its paid plan a Pro user at every cap still costs only about Rs 25 a month.
 */
export const QUOTAS: Record<'journal' | 'coach' | 'refresh' | 'money' | 'report' | 'food', Record<RuleTier, Rule>> = {
  journal: { free: { limit: 0, window: 'day' }, pro: { limit: 1, window: 'day' } },
  coach: { free: { limit: 3, window: 'week' }, pro: { limit: 10, window: 'day', cap: { limit: 200, window: 'month' } } },
  refresh: { free: { limit: 0, window: 'day' }, pro: { limit: 1, window: 'week' } },
  money: { free: { limit: 0, window: 'day' }, pro: { limit: 1, window: 'day' } },
  report: { free: { limit: 0, window: 'day' }, pro: { limit: 1, window: 'day' } },
  /** Meal estimates the table could not answer. The table itself is free and unlimited. */
  food: { free: { limit: 3, window: 'day' }, pro: { limit: 15, window: 'day' } },
};

export type QuotaState = { limit: number; used: number; remaining: number; window: Window; resetsAt: string | null };

async function stateOf(userId: string, job: keyof typeof QUOTAS, limit: number, window: Window): Promise<QuotaState> {
  const { used, oldest } = await callsSince(userId, job, new Date(Date.now() - WINDOW_MS[window]));
  const remaining = Math.max(0, limit - used);
  return { limit, used, remaining, window, resetsAt: remaining === 0 && oldest ? new Date(oldest.getTime() + WINDOW_MS[window]).toISOString() : null };
}

/** The tier's limit for this job; when a fair-use cap is used up first, the cap is what the user sees. */
export async function quotaFor(userId: string, access: Access, job: keyof typeof QUOTAS): Promise<QuotaState> {
  const rule = QUOTAS[job][hasAi(access) ? 'pro' : 'free'];
  const main = await stateOf(userId, job, rule.limit, rule.window);
  if (!rule.cap || main.remaining === 0) return main;
  const cap = await stateOf(userId, job, rule.cap.limit, rule.cap.window);
  return cap.remaining < main.remaining ? cap : main;
}

export type GateResult = { ok: true } | { ok: false; reason: 'off' | 'no-key' | 'budget' | 'subscription' | 'quota' };

/** Can this user run this AI job right now? Checks the switch, the key, the subscription, the monthly budget, then the quota. */
export async function aiGate(opts: { job: AiJob; access?: Access; quota?: QuotaState; enabled?: boolean; keyed?: boolean; free?: boolean }): Promise<GateResult> {
  if (opts.enabled === false) return { ok: false, reason: 'off' };
  // Without trial or Pro, only jobs whose free tier has an allowance (chat, meal estimates) go on to the quota.
  // free: false keeps a job Pro-only whatever its free allowance says.
  const freeOk = opts.free ?? Boolean(opts.quota && opts.quota.limit > 0);
  if (opts.access && !hasAi(opts.access) && !freeOk) return { ok: false, reason: 'subscription' };
  if (!(opts.keyed ?? aiConfigured(opts.job))) return { ok: false, reason: 'no-key' };
  if ((await monthSpendUsd()) >= config.AI_MONTHLY_BUDGET_USD) return { ok: false, reason: 'budget' };
  if (opts.quota && opts.quota.remaining <= 0) return { ok: false, reason: 'quota' };
  return { ok: true };
}
