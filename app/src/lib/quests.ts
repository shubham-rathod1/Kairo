/**
 * Which quests show today and what they say. Pure and import-free (types only) so it runs under
 * `node --test` (see test/). Works on saved plans too, because it runs at display time.
 */
import type { Plan, Quest } from './plan/types';
/** Same rule as onDay in quest-days.ts (Monday is bit 0), inlined so this file stays import-free for node --test. */
const onDay = (mask: number | undefined, d: Date) => mask == null || (mask & 127) === 0 || (mask & (1 << ((d.getDay() + 6) % 7))) !== 0;

type Q = Quest & { id: string; base?: string; days?: number };

/** Smart quests are recognised by the plan's own title, so renaming one keeps its logger and split-day rules. */
const planTitle = (q: Quest & { base?: string }) => (q.base ?? q.title).trim();

/** Screens a quest can open so the user logs the proof instead of ticking a box. */
export type LoggerRoute = '/log-workout' | '/log-meal' | '/log-money' | '/journal/new';

export const isTrainingQuest = (q: Quest & { base?: string }) => q.stat === 'strength' && q.cadence === 'daily' && /^training\b/i.test(planTitle(q));
export const isProteinQuest = (q: Quest & { base?: string }) => q.stat === 'vitality' && /protein/i.test(planTitle(q));
export const isExpenseQuest = (q: Quest & { base?: string }) => q.stat === 'wealth' && /expense/i.test(planTitle(q));

/** The logger a quest row opens, or null when tapping it just ticks it. */
export function loggerFor(q: Q): LoggerRoute | null {
  if (q.id === 'journal') return '/journal/new';
  if (q.stat === 'strength') return '/log-workout';
  if (isProteinQuest(q)) return '/log-meal';
  if (isExpenseQuest(q)) return '/log-money';
  return null;
}

export type TrainingDay = { name: string; index: number; rest: boolean };

/**
 * Today's split day, using the same index rule as the Train screen (workouts this week % split length),
 * counted before today so it stays put once today's session is logged. Rest when the split says so,
 * or when this week's target is already met and nothing was logged today.
 */
export function trainingDay(plan: Pick<Plan, 'training'>, workoutsBeforeToday: number, workedOutToday: boolean): TrainingDay | null {
  const split = plan.training.split;
  if (!split.length) return null;
  const index = workoutsBeforeToday % split.length;
  const name = split[index] ?? split[0]!;
  const targetMet = workoutsBeforeToday >= plan.training.daysPerWeek && !workedOutToday;
  return { name, index, rest: /^rest\b/i.test(name.trim()) || targetMet };
}

/**
 * The quests to show today: the training quest is named after today's split day and hidden on rest
 * days, and the protein quest is hidden while the plan has no protein target (it would never clear).
 * A daily quest set to repeat on some days only (its day mask) is hidden on the other days.
 * A quest already ticked in its period always stays, so earned XP never vanishes from the list.
 */
export function questsForToday<T extends Q>(quests: T[], plan: Pick<Plan, 'training' | 'diet'> | null, ctx: { workoutsBeforeToday: number; workedOutToday: boolean; isDone: (q: T) => boolean; today?: Date }): T[] {
  const today = ctx.today ?? new Date();
  const day = plan ? trainingDay(plan, ctx.workoutsBeforeToday, ctx.workedOutToday) : null;
  const out: T[] = [];
  for (const q of quests) {
    const done = ctx.isDone(q);
    if (q.cadence === 'daily' && !done && !onDay(q.days, today)) continue;
    if (!plan) {
      out.push(q);
      continue;
    }
    if (isTrainingQuest(q) && day) {
      if (day.rest && !done) continue;
      // A title the user chose wins over the split-day name; rest days still hide it.
      const renamed = q.base != null && q.base !== q.title;
      out.push(day.rest || renamed ? q : { ...q, title: `Training: ${day.name}` });
      continue;
    }
    if (isProteinQuest(q) && plan.diet.dailyProteinG == null && !done) continue;
    out.push(q);
  }
  return out;
}
