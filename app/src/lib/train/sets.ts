/**
 * Sets, units and records for Train. Weights are stored in kg; the user picks kg or lb to see and type.
 * Time moves keep seconds in `reps`. Pure and import-free so it runs under `node --test`.
 */

export type Unit = 'kg' | 'lb';
/** One set as done. `kg` is 0 for bodyweight and time moves. */
export type LoggedSet = { kg: number; reps: number; warm?: boolean };
/** A logged exercise. sets/reps/weightKg are the summary older screens and the server read; `log` has every set. */
export type LoggedExercise = { name: string; sets: number; reps: number; weightKg: number; exerciseId?: string; log?: LoggedSet[] };
export type LoggedWorkout = { id: string; day: string; at: number; title: string; exercises: LoggedExercise[]; durationMin?: number };

export const KG_PER_LB = 0.45359237;

const trim = (n: number) => String(Math.round(n * 100) / 100);

/** A stored kg value as the user sees it: kg to 2 places, lb to the nearest half pound. */
export function shownWeight(kg: number, unit: Unit): string {
  if (!kg) return '0';
  return unit === 'kg' ? trim(kg) : trim(Math.round((kg / KG_PER_LB) * 2) / 2);
}

/** What the user typed, in their unit, back to kg. */
export function toKg(value: number, unit: Unit): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return unit === 'kg' ? Math.round(value * 100) / 100 : Math.round(value * KG_PER_LB * 1000) / 1000;
}

/** The smallest usual plate step in each unit, for "add 2.5 kg / 5 lb". */
export const STEP: Record<Unit, number> = { kg: 2.5, lb: 5 };

/** Work sets: warm-ups and empty sets do not count. */
export const workSets = (log: LoggedSet[]) => log.filter((s) => !s.warm && s.reps > 0);

/** Estimated one-rep max (Epley). Bodyweight and time sets score by reps (seconds). */
export function setScore(s: LoggedSet): number {
  return s.kg > 0 ? s.kg * (1 + s.reps / 30) : s.reps;
}

/** The sets of a logged exercise, from its full log, or rebuilt from the summary for older logs. */
export function setsOf(e: LoggedExercise): LoggedSet[] {
  if (e.log?.length) return e.log;
  return Array.from({ length: Math.max(0, e.sets) }, () => ({ kg: e.weightKg || 0, reps: e.reps || 0 }));
}

/** The summary fields saved next to the log: number of work sets, and the heaviest (then longest) set. */
export function summarise(name: string, log: LoggedSet[], exerciseId?: string): LoggedExercise {
  const work = workSets(log);
  const top = [...work].sort((a, b) => b.kg - a.kg || b.reps - a.reps)[0];
  return { name, sets: work.length, reps: top?.reps ?? 0, weightKg: top?.kg ?? 0, ...(exerciseId ? { exerciseId } : {}), log };
}

/** kg lifted: weight × reps over work sets. */
export const volumeOf = (e: LoggedExercise) => workSets(setsOf(e)).reduce((n, s) => n + s.kg * s.reps, 0);
export const workoutVolume = (w: Pick<LoggedWorkout, 'exercises'>) => w.exercises.reduce((n, e) => n + volumeOf(e), 0);
export const workoutSets = (w: Pick<LoggedWorkout, 'exercises'>) => w.exercises.reduce((n, e) => n + workSets(setsOf(e)).length, 0);

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const same = (e: LoggedExercise, name: string, id?: string) => (id && e.exerciseId ? e.exerciseId === id : key(e.name) === key(name));

/** The last time this exercise was done (workouts newest first), skipping the workout being edited. */
export function lastTime(workouts: LoggedWorkout[], name: string, id?: string, skipId?: string): LoggedSet[] | null {
  for (const w of workouts) {
    if (w.id === skipId) continue;
    const e = w.exercises.find((x) => same(x, name, id));
    if (e) return setsOf(e);
  }
  return null;
}

/** Best score this exercise ever reached before (workouts newest first), and the heaviest weight. */
export function bestBefore(workouts: LoggedWorkout[], name: string, id?: string, skipId?: string): { score: number; kg: number; reps: number } | null {
  let score = -1;
  let kg = 0;
  let reps = 0;
  for (const w of workouts) {
    if (w.id === skipId) continue;
    for (const e of w.exercises) {
      if (!same(e, name, id)) continue;
      for (const s of workSets(setsOf(e))) {
        kg = Math.max(kg, s.kg);
        if (setScore(s) > score) [score, reps] = [setScore(s), s.reps];
      }
    }
  }
  return score < 0 ? null : { score, kg, reps };
}

/** A new record: a work set that beats every earlier set of this exercise. Needs history, so a first session is not a "record". */
export function isRecord(s: LoggedSet, before: { score: number } | null): boolean {
  return !!before && !s.warm && s.reps > 0 && setScore(s) > before.score + 1e-6;
}

/** "+2.5 kg" when heavier than ever, else "+2 reps". */
export function recordGain(s: LoggedSet, before: { kg: number; reps: number } | null, unit: Unit): string {
  if (!before) return '';
  if (s.kg > before.kg + 1e-6) return `+${shownWeight(s.kg - before.kg, unit)} ${unit}`;
  const more = s.reps - before.reps;
  return more > 0 ? `+${more} rep${more === 1 ? '' : 's'}` : 'best ever';
}

/** "80 × 8", "12 reps", "45 s", or "—" when there was no such set. */
export function setLabel(s: LoggedSet | undefined, unit: Unit, track: 'weight' | 'reps' | 'time' = 'weight'): string {
  if (!s || !s.reps) return '—';
  if (track === 'time') return `${s.reps} s`;
  if (track === 'reps' || !s.kg) return `${s.reps} reps`;
  return `${shownWeight(s.kg, unit)} × ${s.reps}`;
}

/** Records set in a workout: exercise name -> its best new-record set. */
export function recordsIn(w: LoggedWorkout, earlier: LoggedWorkout[]): Record<string, LoggedSet> {
  const out: Record<string, LoggedSet> = {};
  for (const e of w.exercises) {
    const before = bestBefore(earlier, e.name, e.exerciseId);
    const best = workSets(setsOf(e)).filter((s) => isRecord(s, before)).sort((a, b) => setScore(b) - setScore(a))[0];
    if (best) out[e.name] = best;
  }
  return out;
}

/** Best set per session for one exercise, oldest first, the last `n` sessions. */
export function progressOf(workouts: LoggedWorkout[], name: string, id?: string, n = 6): { day: string; set: LoggedSet }[] {
  const out: { day: string; set: LoggedSet }[] = [];
  for (const w of workouts) {
    const e = w.exercises.find((x) => same(x, name, id));
    if (!e) continue;
    const best = [...workSets(setsOf(e))].sort((a, b) => setScore(b) - setScore(a))[0];
    if (best) out.push({ day: w.day, set: best });
    if (out.length >= n) break;
  }
  return out.reverse();
}

/** Exercises done most often (workouts newest first): name, id, sessions. */
export function topLifts(workouts: LoggedWorkout[], n = 6): { name: string; id?: string; sessions: number }[] {
  const seen = new Map<string, { name: string; id?: string; sessions: number }>();
  for (const w of workouts) {
    for (const e of w.exercises) {
      const k = e.exerciseId ?? key(e.name);
      const cur = seen.get(k);
      if (cur) cur.sessions += 1;
      else seen.set(k, { name: e.name, id: e.exerciseId, sessions: 1 });
    }
  }
  return [...seen.values()].sort((a, b) => b.sessions - a.sessions).slice(0, n);
}

/** "1:32" for a rest timer, "24:13" or "1:04:10" for a session. */
export function clock(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** The first number in a rep target: "6–8" -> 6, "10 each leg" -> 10, "45" -> 45. */
export const firstNumber = (reps: string) => Number.parseInt(reps, 10) || 0;
