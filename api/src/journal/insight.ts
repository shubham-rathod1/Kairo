import { z } from 'zod';

import { clamp, findViolation } from '../plans/guardrails.js';
import type { Profile, Stat } from '../plans/types.js';

const STATS = ['strength', 'discipline', 'vitality', 'wealth', 'intellect', 'charisma'] as const;
export const TAGS = ['sleep', 'stress', 'training', 'food', 'money', 'work', 'study', 'social', 'family', 'focus', 'mood', 'health'] as const;

/** What the model may write about an entry. Everything is short, typed and bounded. */
export const InsightDraftSchema = z.object({
  needsSupport: z
    .boolean()
    .describe('true only if the entry mentions self-harm, suicide, wanting to die, or being in danger'),
  summary: z.string().describe('Two short sentences in second person: what the day was like'),
  mood: z.number().int().describe('1 very low, 2 low, 3 okay, 4 good, 5 great'),
  tags: z.array(z.enum(TAGS)).describe('Up to 4 topics the entry is about'),
  wins: z.array(z.string()).describe('0 to 3 things that went well, each under 60 characters'),
  struggles: z.array(z.string()).describe('0 to 3 things that were hard, each under 60 characters, without judging'),
  nudge: z.string().describe('One kind, concrete thing to try tomorrow, under 100 characters'),
  quests: z
    .array(
      z.object({
        title: z.string().describe('A concrete, checkable daily action under 50 characters'),
        stat: z.enum(STATS),
        xp: z.number().int().describe('5 to 20; harder = more'),
      }),
    )
    .describe('0 to 2 daily quests that would help with what the entry describes, not repeating existing quests'),
});
export type InsightDraft = z.infer<typeof InsightDraftSchema>;

export type Insight = {
  /** ai: written by the model and checked. support: crisis words found, fixed support card. none: no AI this time. */
  source: 'ai' | 'support' | 'none';
  /** Why there is no AI insight: off, no-key, budget, quota, timeout, error, shape, diet:<word>, unsafe:<word>. */
  reason?: string;
  summary?: string;
  mood?: number;
  tags?: string[];
  wins?: string[];
  struggles?: string[];
  nudge?: string;
  quests?: { title: string; stat: Stat; cadence: 'daily'; xp: number }[];
};

/** What the model sees besides the entry. No email, ids or numbers that identify the person. */
export type JournalContext = { firstName: string; diet: Profile['diet']; questTitles: string[] };

export interface JournalModel {
  draft(text: string, ctx: JournalContext, userId?: string): Promise<InsightDraft | null>;
}

/**
 * Deterministic check that runs before any model call and costs nothing. When it hits, the app shows
 * a fixed support card and no coaching, whatever the model would have said.
 */
const CRISIS = [
  /\bsuicid/i,
  /\bkill(ing)? my ?self\b/i,
  /\bend(ing)? (my|it all|my life)\b/i,
  /\bwant(ed)? to die\b/i,
  /\bwish i (was|were) dead\b/i,
  /\bself[- ]?harm/i,
  /\bhurt(ing)? my ?self\b/i,
  /\bcut(ting)? my ?self\b/i,
  /\bno reason to live\b/i,
  /\bbetter off without me\b/i,
  /\bkhudkushi\b/i,
  /\bmar(na|ne) (chahta|chahti)\b/i,
  /\bjeena nahi\b/i,
];
export const mentionsCrisis = (text: string) => CRISIS.some((r) => r.test(text));

export const SUPPORT: Insight = { source: 'support' };

const short = (s: string, n: number) => s.trim().replace(/\s+/g, ' ').slice(0, n);

/** Turns a model draft into a safe insight, or explains why it was thrown away. */
export function checkDraft(d: InsightDraft | null, ctx: JournalContext): Insight {
  if (!d) return { source: 'none', reason: 'no-reply' };
  const parsed = InsightDraftSchema.safeParse(d);
  if (!parsed.success) return { source: 'none', reason: 'shape' };
  const x = parsed.data;
  if (x.needsSupport) return SUPPORT;

  const existing = new Set(ctx.questTitles.map((t) => t.toLowerCase().trim()));
  const quests = x.quests
    .map((q) => ({ title: short(q.title, 60), stat: q.stat, cadence: 'daily' as const, xp: clamp(q.xp, 5, 20) }))
    .filter((q) => q.title.length >= 3 && !existing.has(q.title.toLowerCase()))
    .slice(0, 2);
  const nudge = short(x.nudge, 140);

  // Only the advice is checked against diet and safety words. The summary may repeat what the user
  // wrote (a vegetarian's friend ordering chicken, a mention of their own medication) and that is fine.
  const violation = findViolation([nudge, ...quests.map((q) => q.title)], ctx.diet);
  if (violation) return { source: 'none', reason: violation };

  const summary = short(x.summary, 280);
  if (!summary) return { source: 'none', reason: 'shape' };
  return {
    source: 'ai',
    summary,
    mood: clamp(x.mood, 1, 5),
    tags: [...new Set(x.tags)].slice(0, 4),
    wins: x.wins.map((w) => short(w, 80)).filter(Boolean).slice(0, 3),
    struggles: x.struggles.map((w) => short(w, 80)).filter(Boolean).slice(0, 3),
    nudge,
    quests,
  };
}

/** The full path for one entry: crisis check, then the model, then the checks. Never throws. */
export async function buildInsight(
  text: string,
  ctx: JournalContext,
  model: JournalModel,
  userId?: string,
): Promise<Insight> {
  if (mentionsCrisis(text)) return SUPPORT;
  try {
    return checkDraft(await model.draft(text, ctx, userId), ctx);
  } catch (e) {
    return { source: 'none', reason: e instanceof Error && /timeout|timed out/i.test(e.message) ? 'timeout' : 'error' };
  }
}
