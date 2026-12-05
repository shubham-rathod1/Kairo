/**
 * The training week: each workout carries the weekdays it is done on (a bit mask, Monday is bit 0, the
 * same rule as quest days). Today's workout is the one that has today's weekday. One workout per day.
 * Pure and import-free (types only) so it runs under `node --test`.
 */

/** Monday first, the order the week strip shows. */
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WEEKDAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

/** Anything with a name and a day mask: a saved workout. */
export type WeekWorkout = { id: string; name: string; days?: number };

/** Monday = 0 ... Sunday = 6. */
export const weekdayOf = (d: Date) => (d.getDay() + 6) % 7;
export const hasDay = (mask: number | undefined, i: number) => !!mask && (mask & (1 << i)) !== 0;
export const dayBit = (i: number) => 1 << i;
/** How many days a mask has. */
export const dayCount = (mask: number | undefined) => {
  let n = 0;
  for (let i = 0; i < 7; i++) if (hasDay(mask, i)) n++;
  return n;
};

/** "Mon", "Mon, Thu", "Every day", "" for none. */
export function daysLabel(mask: number | undefined): string {
  const n = dayCount(mask);
  if (n === 7) return 'Every day';
  return WEEKDAYS.filter((_, i) => hasDay(mask, i)).join(', ');
}

/** Local "YYYY-MM-DD", the same as dayKey in lib/progress. */
export function keyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The workout on a weekday (0 = Monday). One per day; if old data has two, the first in the list wins. */
export function workoutOnDay<T extends WeekWorkout>(workouts: T[], i: number): T | undefined {
  return workouts.find((w) => hasDay(w.days, i));
}
export const workoutOn = <T extends WeekWorkout>(workouts: T[], date: Date) => workoutOnDay(workouts, weekdayOf(date));

/**
 * Turn a weekday on or off for one workout. Turning it on takes that day away from any other workout
 * (one workout per day), and says which one lost it.
 */
export function setWorkoutDay<T extends WeekWorkout>(workouts: T[], id: string, i: number, on: boolean): { workouts: T[]; movedFrom: T | null } {
  if (i < 0 || i > 6 || !workouts.some((w) => w.id === id)) return { workouts, movedFrom: null };
  let movedFrom: T | null = null;
  const next = workouts.map((w) => {
    if (w.id === id)
      return {
        ...w,
        days: on ? (w.days ?? 0) | dayBit(i) : (w.days ?? 0) & ~dayBit(i),
      };
    if (on && hasDay(w.days, i)) {
      movedFrom = w;
      return { ...w, days: (w.days ?? 0) & ~dayBit(i) };
    }
    return w;
  });
  return { workouts: next, movedFrom };
}

/** Days of the week that have a workout. */
export function plannedMask(workouts: WeekWorkout[]): number {
  return workouts.reduce((m, w) => m | ((w.days ?? 0) & 127), 0);
}

/** Monday to Sunday of the week that holds `d`, at local midnight. */
export function weekOf(d: Date): Date[] {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - weekdayOf(d));
  return Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
}

export type DayState = 'done' | 'today' | 'planned' | 'missed' | 'rest';
export type WeekDay<T extends WeekWorkout> = {
  index: number;
  date: Date;
  key: string;
  workout?: T;
  state: DayState;
  isToday: boolean;
};

/**
 * This week, day by day. A day with any workout logged is done, planned or not. Past planned days with
 * nothing logged are missed. Today stays "today" until something is logged.
 */
export function weekStatus<T extends WeekWorkout>(workouts: T[], trainedDays: Iterable<string>, today: Date): WeekDay<T>[] {
  const trained = new Set(trainedDays);
  const todayKey = keyOf(today);
  return weekOf(today).map((date, index) => {
    const key = keyOf(date);
    const workout = workoutOnDay(workouts, index);
    const isToday = key === todayKey;
    let state: DayState;
    if (trained.has(key)) state = 'done';
    else if (isToday) state = 'today';
    else if (key < todayKey) state = workout ? 'missed' : 'rest';
    else state = workout ? 'planned' : 'rest';
    return { index, date, key, workout, state, isToday };
  });
}

/** "2 of 4 done": days trained this week, and days planned. Extra days trained count, so done can pass planned. */
export function weekCount(week: WeekDay<WeekWorkout>[]): {
  done: number;
  planned: number;
} {
  return {
    done: week.filter((d) => d.state === 'done').length,
    planned: week.filter((d) => d.workout).length,
  };
}

/**
 * A planned day this week that was missed and not made up yet: the latest missed day before today, if
 * nothing was logged after it and today has no log yet. Null when there is nothing to catch up on.
 */
export function missedDay<T extends WeekWorkout>(week: WeekDay<T>[]): WeekDay<T> | null {
  const t = week.findIndex((d) => d.isToday);
  if (t < 0 || week[t]!.state === 'done') return null;
  for (let i = t - 1; i >= 0; i--) {
    const d = week[i]!;
    if (d.state === 'done') return null;
    if (d.state === 'missed') return d;
  }
  return null;
}

/** "yesterday", or the weekday's name. */
export function whenLabel(day: { date: Date }, today: Date): string {
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  return keyOf(day.date) === keyOf(y) ? 'yesterday' : `on ${WEEKDAYS_LONG[weekdayOf(day.date)]}`;
}

/** Which weekdays to train for N days a week (Monday = 0), spread out with rest between where possible. */
export const SPREAD: Record<number, number[]> = {
  1: [2],
  2: [1, 4],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

/**
 * Days for an older split (a list of days that took turns): each training day of the split, in order,
 * fills the next weekday of the spread for `perWeek` days, going round the split again if the week has
 * more days than the split. Returns a mask per split entry (same order; rest entries get 0).
 */
export function spreadSplit(entries: { rest: boolean }[], perWeek: number): number[] {
  const masks = entries.map(() => 0);
  const training = entries.map((e, i) => (e.rest ? -1 : i)).filter((i) => i >= 0);
  if (!training.length) return masks;
  const slots = SPREAD[Math.min(7, Math.max(1, Math.round(perWeek) || training.length))] ?? SPREAD[3]!;
  slots.forEach((day, k) => {
    const entry = training[k % training.length]!;
    masks[entry] = masks[entry]! | dayBit(day);
  });
  return masks;
}

/** "Leg day" -> "Leg", "Home full body" -> "Home": the first word, short enough for the week strip. */
export const shortName = (name: string) => (name.trim().split(/\s+/)[0] || name).slice(0, 6);

/** One day of an older split, and what it turns into: a template copy, or a plain named workout. */
export type SplitEntry = { name: string; templateId?: string; routineId?: string; rest: boolean };
export type Seeded = WeekWorkout & { templateId?: string; items: unknown[] };

/**
 * The week from an older split: each training day becomes a workout on spread-out weekdays (see
 * spreadSplit). A day that names one of the user's workouts uses it; one that matches a template uses
 * the user's copy of it, or a new copy (`t-<template>`); anything else becomes an empty workout with
 * that name. Two split days with the same template share one workout and get both days.
 * `asTemplate` turns a day into a template copy, or null when no template fits.
 */
export function seedFromSplit<T extends Seeded>(split: SplitEntry[], routines: T[], perWeek: number, asTemplate: (e: SplitEntry) => T | null): T[] {
  const masks = spreadSplit(split, perWeek);
  const out = [...routines];
  split.forEach((d, i) => {
    const mask = masks[i] ?? 0;
    if (!mask) return;
    let at = d.routineId ? out.findIndex((r) => r.id === d.routineId) : -1;
    if (at < 0) {
      const copy = asTemplate(d);
      if (copy) {
        at = out.findIndex((r) => r.templateId === copy.templateId);
        if (at < 0) at = out.push(copy) - 1;
      } else {
        const id = `n-${d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'workout'}`;
        at = out.findIndex((r) => r.id === id);
        if (at < 0) at = out.push({ id, name: d.name.trim().slice(0, 40) || 'Workout', items: [] } as unknown as T) - 1;
      }
    }
    out[at] = { ...out[at]!, days: (out[at]!.days ?? 0) | mask };
  });
  return out;
}
