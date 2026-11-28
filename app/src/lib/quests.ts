/**
 * Which quests show today and what they say. Pure and import-free (types only) so it runs under
 * `node --test` (see test/). Works on saved plans too, because it runs at display time.
 */
import type { Plan, Quest } from './plan/types';

type Q = Quest & { id: string };

/** Screens a quest can open so the user logs the proof instead of ticking a box. */
export type LoggerRoute = '/log-workout' | '/log-meal' | '/log-money' | '/journal/new';

export const isTrainingQuest = (q: Quest) => q.stat === 'strength' && q.cadence === 'daily' && /^training\b/i.test(q.title.trim());
export const isProteinQuest = (q: Quest) => q.stat === 'vitality' && /protein/i.test(q.title);
export const isExpenseQuest = (q: Quest) => q.stat === 'wealth' && /expense/i.test(q.title);

/** The logger a quest row opens, or null when tapping it just ticks it. */
export function loggerFor(q: Q): LoggerRoute | null {
  if (q.id === 'journal') return '/journal/new';
  if (q.stat === 'strength') return '/log-workout';
  if (isProteinQuest(q)) return '/log-meal';
  if (isExpenseQuest(q)) return '/log-money';
  return null;
}

export const LOGGER_LABEL: Record<LoggerRoute, string> = {
  '/log-workout': 'Log workout',
  '/log-meal': 'Log a meal',
  '/log-money': 'Log an expense',
  '/journal/new': 'Talk about your day',
};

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
 * A quest already ticked in its period always stays, so earned XP never vanishes from the list.
 */
export function questsForToday<T extends Q>(quests: T[], plan: Pick<Plan, 'training' | 'diet'> | null, ctx: { workoutsBeforeToday: number; workedOutToday: boolean; isDone: (q: T) => boolean }): T[] {
  if (!plan) return quests;
  const day = trainingDay(plan, ctx.workoutsBeforeToday, ctx.workedOutToday);
  const out: T[] = [];
  for (const q of quests) {
    const done = ctx.isDone(q);
    if (isTrainingQuest(q) && day) {
      if (day.rest && !done) continue;
      out.push(day.rest ? q : { ...q, title: `Training: ${day.name}` });
      continue;
    }
    if (isProteinQuest(q) && plan.diet.dailyProteinG == null && !done) continue;
    out.push(q);
  }
  return out;
}
