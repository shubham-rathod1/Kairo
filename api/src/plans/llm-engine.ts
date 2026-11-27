import { z } from 'zod';

import { largestAmount } from '../ai/numbers.js';
import { trimWords } from '../ai/text.js';
import { clamp, DIET_RULE, findViolation } from './guardrails.js';
import { TemplatePlanEngine } from './template-engine.js';
import type { Plan, PlanEngine, Profile, Quest } from './types.js';

const STATS = ['strength', 'discipline', 'vitality', 'wealth', 'intellect', 'charisma'] as const;

/** What the model is allowed to write. Numbers that matter (protein, saving %, budget) are not in here. */
export const AiDraftSchema = z.object({
  summary: z.string().describe('Two short motivating sentences addressed to the user by first name'),
  quests: z
    .array(
      z.object({
        title: z.string().describe('A concrete, checkable action, under 50 characters'),
        stat: z.enum(STATS),
        cadence: z.enum(['daily', 'weekly']),
        xp: z.number().int().describe('10 to 30; harder = more'),
      }),
    )
    .describe('5 to 9 quests across the six stats, including every habit the user wants to build'),
  trainingSplit: z.array(z.string()).describe('One short session name per training day, exactly trainingDaysPerWeek items'),
  dietNotes: z.array(z.string()).describe('2 to 4 practical tips that respect the diet strictly'),
  moneySteps: z.array(z.string()).describe('3 to 5 habit-level money steps for this profession and income band'),
  dreams: z
    .array(z.object({ dream: z.string(), milestones: z.array(z.string()).describe('4 concrete milestones: this week, 30 days, 90 days, 1 year') }))
    .describe('One entry per dream, in the order given'),
});
export type AiDraft = z.infer<typeof AiDraftSchema>;

/** The trimmed profile the model sees: no email, no ids, income as a band. */
export type AiInput = {
  firstName: string;
  ageBand: string;
  profession: string;
  incomeBand: string;
  trainingLevel: Profile['trainingLevel'];
  trainingDaysPerWeek: number;
  diet: Profile['diet'];
  /** The only diet rule the model sees, so it does not echo other diets' forbidden foods. */
  dietRule: string;
  dailyProteinG: number | null;
  saveTargetPct: number;
  /** What the saving plan adds up to, so money milestones stay realistic. */
  monthlySaveTarget: number;
  savedInOneYear: number;
  currentHabits: string[];
  wantedHabits: string[];
  dreams: string[];
};

/** Anything that can turn an AiInput into a draft. The real one calls Claude; tests use a fake. */
export interface PlanModel {
  draft(input: AiInput, userId?: string): Promise<AiDraft | null>;
}

export function toAiInput(p: Profile, base: Plan): AiInput {
  const decade = Math.floor(p.age / 10) * 10;
  const k = Math.round(p.monthlyIncome / 1000);
  const band = k < 25 ? 'under 25k' : k < 50 ? '25k-50k' : k < 100 ? '50k-100k' : k < 250 ? '100k-250k' : '250k+';
  return {
    firstName: p.name.trim().split(/\s+/)[0] ?? 'there',
    ageBand: `${decade}s`,
    profession: p.profession.slice(0, 60),
    incomeBand: `${p.currency} ${band} per month`,
    trainingLevel: p.trainingLevel,
    trainingDaysPerWeek: base.training.daysPerWeek,
    diet: p.diet,
    dietRule: DIET_RULE[p.diet],
    dailyProteinG: base.diet.dailyProteinG,
    saveTargetPct: base.money.saveTargetPct,
    monthlySaveTarget: base.money.monthlySaveTarget,
    savedInOneYear: base.money.monthlySaveTarget * 12,
    currentHabits: p.currentHabits.slice(0, 10),
    wantedHabits: p.wantedHabits.slice(0, 10),
    dreams: p.dreams.slice(0, 3),
  };
}

type Logger = { warn: (obj: object, msg: string) => void };

/**
 * AI plan engine. Rules decide every number; the model writes the words.
 * Any failure (no reply, timeout, refusal, bad shape, diet or safety violation)
 * returns the template plan, so a user always gets a plan.
 */
export class LlmPlanEngine implements PlanEngine {
  readonly name = 'llm';
  private template = new TemplatePlanEngine();

  constructor(
    private model: PlanModel,
    private log?: Logger,
  ) {}

  async generate(profile: Profile, ctx?: { userId?: string }): Promise<Plan> {
    const base = await this.template.generate(profile);
    const fallback = (why: string): Plan => {
      this.log?.warn({ why }, 'AI plan rejected, using template');
      return { ...base, source: `template:${why}` };
    };

    let draft: AiDraft | null;
    try {
      draft = await this.model.draft(toAiInput(profile, base), ctx?.userId);
    } catch (e) {
      return fallback(e instanceof Error && /timeout/i.test(e.message) ? 'timeout' : 'error');
    }
    if (!draft) return fallback('no-reply');

    const parsed = AiDraftSchema.safeParse(draft);
    if (!parsed.success) return fallback('shape');
    const d = parsed.data;

    const quests: Quest[] = d.quests
      .filter((q) => q.title.trim().length > 0)
      .slice(0, 10)
      .map((q) => ({ title: trimWords(q.title, 60), stat: q.stat, cadence: q.cadence, xp: clamp(q.xp, 5, 30) }));
    if (quests.length < 3) return fallback('too-few-quests');

    const split = d.trainingSplit.length === base.training.daysPerWeek ? d.trainingSplit.map((s) => trimWords(s, 40)) : base.training.split;
    // Money milestones must fit the saving plan: this week, 30 days, 90 days, 1 year (5% slack).
    const horizonMonths = [0.25, 1, 3, 12, 24];
    const fitsSaving = (m: string, i: number) => largestAmount(m) <= base.money.monthlySaveTarget * (horizonMonths[i] ?? 24) * 1.05;
    const dreams = profile.dreams.map((dream, i) => {
      const m = d.dreams[i]?.milestones.filter(Boolean).slice(0, 5);
      const ok = m && m.length >= 2 && m.every(fitsSaving);
      if (m && !ok) this.log?.warn({ why: 'money-milestone' }, 'AI dream milestones did not fit the saving plan, using template ones');
      return { dream, milestones: ok ? m.map((x) => trimWords(x, 120)) : base.dreams[i]!.milestones };
    });
    const dietNotes = d.dietNotes.filter(Boolean).slice(0, 4);
    const moneySteps = d.moneySteps.filter(Boolean).slice(0, 5);

    const texts = [d.summary, ...quests.map((q) => q.title), ...split, ...dietNotes, ...moneySteps, ...dreams.flatMap((x) => x.milestones)];
    const violation = findViolation(texts, profile.diet);
    if (violation) {
      // Plan text holds no private data; log the sentence so prompt problems can be fixed.
      this.log?.warn({ why: violation, text: texts.find((t) => findViolation([t], profile.diet)) }, 'AI plan text rejected');
      return fallback(violation);
    }

    return {
      source: 'llm',
      summary: trimWords(d.summary, 280) || base.summary,
      quests,
      training: { daysPerWeek: base.training.daysPerWeek, split },
      diet: { ...base.diet, notes: dietNotes.length ? dietNotes : base.diet.notes },
      money: { ...base.money, steps: moneySteps.length >= 2 ? moneySteps : base.money.steps },
      dreams,
    };
  }
}
