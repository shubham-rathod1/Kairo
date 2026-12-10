import { z } from 'zod';

import { numbersFit } from '../ai/numbers.js';
import { findViolation } from '../plans/guardrails.js';

/** What the app sends: this month's totals, already added up on the phone. No notes, no merchants. */
export const SpendingSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  currency: z.string().length(3).default('INR'),
  /** Monthly income from the profile plus any income logged this month. */
  income: z.number().nonnegative().max(1e9),
  /** The plan's monthly saving target. */
  saveTarget: z.number().nonnegative().max(1e9),
  /** Day of the month today (1-31) and days in the month, for the pace. */
  dayOfMonth: z.number().int().min(1).max(31),
  daysInMonth: z.number().int().min(28).max(31),
  categories: z
    .array(z.object({ name: z.string().trim().min(1).max(40), total: z.number().nonnegative().max(1e9), count: z.number().int().nonnegative().max(10_000) }))
    .max(20),
});
export type Spending = z.infer<typeof SpendingSchema>;

/** Numbers worked out by rules, never by the model. */
export type SpendingFacts = {
  spent: number;
  budget: number;
  /** Share of the month's budget already spent, in percent. */
  spentPct: number;
  /** Budget left, and what that allows per remaining day (both 0 when over). */
  left: number;
  perDayLeft: number;
  /** Days left in the month, counting today. */
  daysLeft: number;
  projected: number;
  onTrack: boolean;
  savedSoFar: number;
  top: { name: string; total: number; sharePct: number }[];
};

export function factsOf(s: Spending): SpendingFacts {
  const spent = s.categories.reduce((n, c) => n + c.total, 0);
  const budget = Math.max(0, s.income - s.saveTarget);
  const projected = Math.round((spent / s.dayOfMonth) * s.daysInMonth);
  const top = [...s.categories]
    .sort((a, b) => b.total - a.total)
    .slice(0, 3)
    .map((c) => ({ name: c.name, total: Math.round(c.total), sharePct: spent ? Math.round((c.total / spent) * 100) : 0 }));
  const left = Math.max(0, Math.round(budget - spent));
  const daysLeft = Math.max(1, s.daysInMonth - s.dayOfMonth + 1);
  return {
    spent: Math.round(spent),
    budget: Math.round(budget),
    spentPct: budget ? Math.round((spent / budget) * 100) : 0,
    left,
    perDayLeft: Math.round(left / daysLeft),
    daysLeft,
    projected,
    onTrack: projected <= budget,
    savedSoFar: Math.round(s.income - spent),
    top,
  };
}

/** Every figure the model may quote: the rules' numbers and the user's own totals. */
export function allowedNumbers(s: Spending, f: SpendingFacts) {
  const amounts = [s.income, s.saveTarget, f.spent, f.budget, f.left, f.perDayLeft, f.projected, f.savedSoFar, Math.abs(f.projected - f.budget)];
  for (const c of s.categories) amounts.push(c.total, c.count);
  const percents = [f.spentPct, ...f.top.map((t) => t.sharePct), s.income ? Math.round((s.saveTarget / s.income) * 100) : 0];
  return { amounts, percents, days: [f.daysLeft] };
}

export const MoneyDraftSchema = z.object({
  headline: z.string().describe('One short sentence on how this month is going, using the given numbers'),
  observations: z.array(z.string()).describe('2 or 3 specific things the numbers show, each under 120 characters'),
  tips: z.array(z.string()).describe('3 practical, habit-level ways to spend less or save more this month, each under 120 characters'),
});
export type MoneyDraft = z.infer<typeof MoneyDraftSchema>;

export type MoneyInsight = {
  /** ai: written by the model and checked. rules: the free, rule-based read. */
  source: 'ai' | 'rules';
  reason?: string;
  headline: string;
  observations: string[];
  tips: string[];
  facts: SpendingFacts;
};

export interface MoneyModel {
  draft(s: Spending, facts: SpendingFacts, userId?: string): Promise<MoneyDraft | null>;
}

const fmt = (n: number, currency: string) => {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${currency} ${Math.round(n)}`;
  }
};

const CATEGORY_TIPS: Record<string, string> = {
  food: 'Cook or pack lunch three days a week; eating out is usually the easiest place to cut.',
  dining: 'Cook or pack lunch three days a week; eating out is usually the easiest place to cut.',
  shopping: 'Wait 48 hours before any non-essential buy. Most of the urge passes.',
  transport: 'Group errands into one trip and compare a monthly pass with daily fares.',
  travel: 'Group errands into one trip and compare a monthly pass with daily fares.',
  bills: 'Check every subscription and plan you pay for; cancel the ones you did not use last month.',
  subscriptions: 'Cancel subscriptions you did not use last month. Re-join later if you miss them.',
  entertainment: 'Set a fixed weekly fun amount and stop when it is gone.',
  rent: 'Rent is fixed for now; look for savings in the flexible categories instead.',
};

/** The free read: always available, no model. Also the fallback when the AI is unavailable or off. */
export function ruleInsight(s: Spending, facts: SpendingFacts, reason?: string): MoneyInsight {
  const f = (n: number) => fmt(n, s.currency);
  const headline = !facts.spent
    ? 'No spending logged this month yet. Log a week of expenses to see where your money goes.'
    : facts.onTrack
      ? `On track: at this pace you'll spend about ${f(facts.projected)} of your ${f(facts.budget)} budget.`
      : `At this pace you'll spend about ${f(facts.projected)}, over your ${f(facts.budget)} budget by ${f(facts.projected - facts.budget)}.`;
  const observations = facts.top.map((t) => `${t.name}: ${f(t.total)} so far, ${t.sharePct}% of your spending.`);
  const tips: string[] = [];
  for (const t of facts.top) {
    const tip = CATEGORY_TIPS[t.name.toLowerCase()];
    if (tip && !tips.includes(tip)) tips.push(tip);
  }
  tips.push(`Move your ${f(s.saveTarget)} saving to a separate account on payday, before you spend.`);
  if (tips.length < 3) tips.push('Write down every expense for a week. Seeing it is half the saving.');
  return { source: 'rules', reason, headline, observations, tips: tips.slice(0, 3), facts };
}

/** AI words, rule numbers. Anything off (no reply, bad shape, unsafe advice) falls back to the rule read. */
export async function buildMoneyInsight(s: Spending, model: MoneyModel, userId?: string): Promise<MoneyInsight> {
  const facts = factsOf(s);
  if (!facts.spent) return ruleInsight(s, facts);
  let d: MoneyDraft | null;
  try {
    d = await model.draft(s, facts, userId);
  } catch (e) {
    return ruleInsight(s, facts, e instanceof Error && /timeout/i.test(e.name + e.message) ? 'timeout' : 'error');
  }
  if (!d) return ruleInsight(s, facts, 'no-reply');
  const parsed = MoneyDraftSchema.safeParse(d);
  if (!parsed.success) return ruleInsight(s, facts, 'shape');
  // Any sentence quoting a number the rules did not produce is dropped; the headline falls back to the rule one.
  const allowed = allowedNumbers(s, facts);
  const fits = (x: string) => numbersFit(x, allowed);
  const rules = ruleInsight(s, facts);
  const clean = (xs: string[], n: number) => xs.map((x) => x.trim().slice(0, 160)).filter((x) => x && fits(x)).slice(0, n);
  const headline = parsed.data.headline.trim().slice(0, 200);
  const tips = clean(parsed.data.tips, 3);
  const out = {
    headline: headline && fits(headline) ? headline : rules.headline,
    observations: clean(parsed.data.observations, 3),
    tips: tips.length >= 2 ? tips : [...tips, ...rules.tips.filter((t) => !tips.includes(t))].slice(0, 3),
  };
  if (!parsed.data.tips.length) return ruleInsight(s, facts, 'shape');
  const bad = findViolation([out.headline, ...out.observations, ...out.tips], 'any');
  if (bad) return ruleInsight(s, facts, bad);
  return { source: 'ai', ...out, facts };
}
