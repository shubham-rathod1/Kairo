/**
 * Which days a quest repeats on, as a 7-bit mask: Monday is bit 0, Sunday bit 6. One number per quest,
 * so it syncs as a tiny field and "is it on today?" is a single bit test. Pure and import-free so it
 * runs under `node --test` (see test/quest-days.test.ts).
 */

export const EVERY_DAY = 0b1111111; // 127
export const WEEKDAYS = 0b0011111; // 31
export const WEEKENDS = 0b1100000; // 96

export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/** The bit index of a date: Monday 0 ... Sunday 6 (getDay() starts on Sunday). */
export const dayIndex = (d: Date) => (d.getDay() + 6) % 7;

/** True when the quest repeats on that date. No mask (or an empty one) means every day. */
export function onDay(mask: number | undefined, d: Date): boolean {
  if (mask == null || (mask & EVERY_DAY) === 0) return true;
  return (mask & (1 << dayIndex(d))) !== 0;
}

/** Flip one day; the last day can't be turned off, so a mask is never empty. */
export function toggleDay(mask: number, index: number): number {
  const next = mask ^ (1 << index);
  return next & EVERY_DAY ? next : mask;
}

export const isEveryDay = (mask: number | undefined) => mask == null || (mask & EVERY_DAY) === EVERY_DAY || (mask & EVERY_DAY) === 0;

/** "Every day", "Weekdays", "Weekends", or the days in order: "Mon, Wed, Fri". */
export function daysLabel(mask: number | undefined): string {
  if (isEveryDay(mask)) return 'Every day';
  const m = mask! & EVERY_DAY;
  if (m === WEEKDAYS) return 'Weekdays';
  if (m === WEEKENDS) return 'Weekends';
  return DAY_NAMES.filter((_, i) => m & (1 << i)).join(', ');
}
