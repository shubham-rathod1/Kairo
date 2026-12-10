import { z } from 'zod';

import { numbersFit } from '../ai/numbers.js';
import { findViolation } from '../plans/guardrails.js';

/**
 * The daily report. The phone sends today's totals (already added up, no notes, no entry text); the rules
 * here turn them into facts and a focus for tomorrow. The model, when the user has AI, only writes a few
 * sentences of feedback around those facts and may not quote a number the rules did not produce.
 */
export const DaySchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  currency: z.string().length(3).default('INR'),
  quests: z.object({ done: z.number().int().min(0).max(100), total: z.number().int().min(0).max(100), xp: z.number().int().min(0).max(10_000) }),
  streak: z.number().int().min(0).max(10_000),
  training: z.object({ planned: z.boolean(), done: z.boolean(), day: z.string().max(40).optional() }),
  protein: z.object({ grams: z.number().min(0).max(1000), target: z.number().min(0).max(1000).nullable() }),
  calories: z.number().min(0).max(20_000),
  water: z.object({ glasses: z.number().int().min(0).max(50), target: z.number().int().min(1).max(50) }),
  money: z.object({ spent: z.number().min(0).max(1e9), dailyLimit: z.number().min(0).max(1e9).nullable() }),
  /** 1 (rough) to 5 (great) from today's journal read, or null. */
  mood: z.number().int().min(1).max(5).nullable(),
});
export type Day = z.infer<typeof DaySchema>;

export type Area = 'quests' | 'training' | 'protein' | 'water' | 'money' | 'journal';

/** One line per area, worked out by rules. good: hit, short: missed, none: nothing to judge. */
export type Fact = { area: Area; label: string; value: string; status: 'good' | 'short' | 'none' };

export type DailyReport = {
  source: 'ai' | 'rules';
  reason?: string;
  headline: string;
  feedback: string[];
  focus: string;
  score: number;
  facts: Fact[];
};

export const ReportDraftSchema = z.object({
  feedback: z.array(z.string()).describe('3 or 4 short sentences of warm, specific feedback on today, using only the given facts'),
  focus: z.string().describe('One concrete thing to focus on tomorrow, under 100 characters'),
});
export type ReportDraft = z.infer<typeof ReportDraftSchema>;

export interface ReportModel {
  draft(d: Day, facts: Fact[], focus: string, userId?: string): Promise<ReportDraft | null>;
}

const fmt = (n: number, currency: string) => {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${currency} ${Math.round(n)}`;
  }
};

const MOODS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];

export function factsOf(d: Day): Fact[] {
  const f = (n: number) => fmt(n, d.currency);
  const facts: Fact[] = [
    { area: 'quests', label: 'Quests', value: `${d.quests.done} of ${d.quests.total} · +${d.quests.xp} XP`, status: d.quests.total === 0 ? 'none' : d.quests.done >= d.quests.total ? 'good' : 'short' },
    {
      area: 'training',
      label: 'Training',
      value: d.training.done ? `Trained${d.training.day ? ` (${d.training.day})` : ''}` : d.training.planned ? `Not logged${d.training.day ? ` (${d.training.day})` : ''}` : 'Rest day',
      status: d.training.done ? 'good' : d.training.planned ? 'short' : 'none',
    },
    {
      area: 'protein',
      label: 'Protein',
      value: d.protein.target ? `${Math.round(d.protein.grams)} of ${Math.round(d.protein.target)} g · ${Math.round(d.calories)} kcal` : `${Math.round(d.protein.grams)} g · ${Math.round(d.calories)} kcal`,
      status: !d.protein.target ? 'none' : d.protein.grams >= d.protein.target ? 'good' : 'short',
    },
    { area: 'water', label: 'Water', value: `${d.water.glasses} of ${d.water.target} glasses`, status: d.water.glasses >= d.water.target ? 'good' : 'short' },
    {
      area: 'money',
      label: 'Spending',
      value: d.money.dailyLimit != null ? `${f(d.money.spent)} of ${f(d.money.dailyLimit)} a day` : `${f(d.money.spent)} spent`,
      status: d.money.dailyLimit == null ? 'none' : d.money.spent <= d.money.dailyLimit ? 'good' : 'short',
    },
    { area: 'journal', label: 'Journal', value: d.mood ? `Mood: ${MOODS[d.mood - 1]}` : 'No entry yet', status: d.mood ? 'good' : 'short' },
  ];
  return facts;
}

/** Share of judged areas that were hit, 0-100. */
export function scoreOf(facts: Fact[]): number {
  const judged = facts.filter((x) => x.status !== 'none');
  return judged.length ? Math.round((judged.filter((x) => x.status === 'good').length / judged.length) * 100) : 0;
}

const FOCUS: Record<Area, (d: Day) => string> = {
  quests: () => 'Clear your daily quests before the evening.',
  training: (d) => (d.training.day ? `Log tomorrow's ${d.training.day} session.` : 'Get your training session in.'),
  protein: () => 'Add a protein source to every meal.',
  water: () => 'Drink a glass of water with each meal.',
  money: () => 'Log every expense and stay under your daily limit.',
  journal: () => 'Talk to Kairo for a minute before bed.',
};

/** The first area that fell short, in order of what moves the day most. */
export function focusOf(d: Day, facts: Fact[]): string {
  const order: Area[] = ['training', 'quests', 'protein', 'money', 'water', 'journal'];
  const miss = order.find((a) => facts.find((x) => x.area === a)?.status === 'short');
  return miss ? FOCUS[miss](d) : 'Keep the same rhythm tomorrow.';
}

export function headlineOf(score: number, facts: Fact[]): string {
  const hit = facts.filter((x) => x.status === 'good').length;
  const judged = facts.filter((x) => x.status !== 'none').length;
  if (!judged) return 'A quiet day. Log a few things tomorrow to see your report.';
  if (score >= 80) return `Strong day: ${hit} of ${judged} areas hit.`;
  if (score >= 50) return `Solid day: ${hit} of ${judged} areas hit.`;
  return `A slower day: ${hit} of ${judged} areas hit. Tomorrow is a fresh start.`;
}

/** The free read: always available, no model. Also the fallback when the AI is unavailable or off. */
export function ruleReport(d: Day, reason?: string): DailyReport {
  const facts = factsOf(d);
  const score = scoreOf(facts);
  const good = facts.filter((x) => x.status === 'good').map((x) => x.label.toLowerCase());
  const short = facts.filter((x) => x.status === 'short').map((x) => x.label.toLowerCase());
  const feedback = [
    good.length ? `You hit ${good.join(', ')}.` : 'Nothing hit yet today, and that is fine. One small win tomorrow restarts the run.',
    ...(short.length ? [`Room to grow: ${short.join(', ')}.`] : []),
    ...(d.streak > 1 ? [`Your streak is ${d.streak} days. Keep it alive tomorrow.`] : []),
  ];
  return { source: 'rules', reason, headline: headlineOf(score, facts), feedback, focus: focusOf(d, facts), score, facts };
}

/** Every number the model may quote: the user's own totals and what the rules produced. */
export function allowedNumbers(d: Day) {
  const amounts = [d.quests.done, d.quests.total, d.quests.xp, d.streak, d.protein.grams, d.protein.target ?? 0, d.calories, d.water.glasses, d.water.target, d.money.spent, d.money.dailyLimit ?? 0].map((n) => Math.round(n));
  return { amounts, percents: [scoreOf(factsOf(d))], days: [d.streak] };
}

/** AI words, rule numbers. Anything off (no reply, bad shape, made-up numbers, unsafe advice) falls back to the rule read. */
export async function buildDailyReport(d: Day, model: ReportModel, userId?: string): Promise<DailyReport> {
  const rules = ruleReport(d);
  let draft: ReportDraft | null;
  try {
    draft = await model.draft(d, rules.facts, rules.focus, userId);
  } catch (e) {
    return ruleReport(d, e instanceof Error && /timeout/i.test(e.name + e.message) ? 'timeout' : 'error');
  }
  if (!draft) return ruleReport(d, 'no-reply');
  const parsed = ReportDraftSchema.safeParse(draft);
  if (!parsed.success) return ruleReport(d, 'shape');
  const allowed = allowedNumbers(d);
  const fits = (x: string) => numbersFit(x, allowed);
  const feedback = parsed.data.feedback
    .map((x) => x.trim().slice(0, 200))
    .filter((x) => x && fits(x))
    .slice(0, 4);
  if (feedback.length < 2) return ruleReport(d, 'numbers');
  const focusText = parsed.data.focus.trim().slice(0, 120);
  const focus = focusText && fits(focusText) ? focusText : rules.focus;
  const bad = findViolation([...feedback, focus], 'any');
  if (bad) return ruleReport(d, bad);
  return { ...rules, source: 'ai', feedback, focus };
}
