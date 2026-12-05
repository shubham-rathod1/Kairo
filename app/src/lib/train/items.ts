/**
 * Small number rules for a workout's exercises (sets, rep targets, rest), and for adding exercises.
 * Pure and import-free so it runs under `node --test`.
 */

export const MAX_SETS = 10;
export const MAX_REST = 600;
export const REST_STEP = 15;

/** Sets go 1 to 10. */
export const bumpSets = (sets: number, by: 1 | -1) => Math.min(MAX_SETS, Math.max(1, Math.round(sets || 1) + by));

/**
 * A rep target moved by one step: every number in it moves, so "6–8" becomes "7–9" and "10 each leg"
 * "11 each leg". Reps step by 1 (1 to 100), seconds by 5 (5 to 600). A target that would drop under the
 * floor, or that has no number, stays as it is ("AMRAP" can't be stepped).
 */
export function bumpReps(reps: string, by: 1 | -1, timed = false): string {
  const step = timed ? 5 : 1;
  const [min, max] = timed ? [5, 600] : [1, 100];
  const nums = (reps.match(/\d+/g) ?? []).map(Number);
  if (!nums.length) return reps;
  if (nums.some((n) => n + by * step < min || n + by * step > max)) return reps;
  return reps.replace(/\d+/g, (n) => String(Number(n) + by * step));
}

/** Rest goes 0 to 10 minutes in 15-second steps. */
export const bumpRest = (secs: number, by: 1 | -1) => Math.min(MAX_REST, Math.max(0, Math.round((secs || 0) / REST_STEP) * REST_STEP + by * REST_STEP));

/** "None", "45 s", "1:30", "2 min". */
export function restLabel(secs: number): string {
  const s = Math.max(0, Math.round(secs || 0));
  if (!s) return 'None';
  if (s < 60) return `${s} s`;
  return s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60} min`;
}

/** A new exercise in a workout: 3 sets of 10 with 90 s rest, or 3 × 45 s with 30 s rest for time moves. */
export const newItem = (exerciseId: string, timed: boolean) => ({
  exerciseId,
  sets: 3,
  reps: timed ? '45' : '10',
  rest: timed ? 30 : 90,
});

/**
 * Exercises picked to add: in the order they were picked, without ones the workout already has, and no
 * more than `max` in all.
 */
export function addPicked<T extends { exerciseId: string }>(items: T[], picked: string[], make: (id: string) => T, max = 20): T[] {
  const have = new Set(items.map((i) => i.exerciseId));
  const out = [...items];
  for (const id of picked) {
    if (out.length >= max) break;
    if (have.has(id)) continue;
    have.add(id);
    out.push(make(id));
  }
  return out;
}
