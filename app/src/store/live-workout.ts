import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/persist-storage';
import type { ExerciseDef, Track } from '@/lib/train/catalog';
import { firstNumber, summarise, type LoggedExercise, type LoggedSet } from '@/lib/train/sets';
import { setsFor, type Level, type PlanItem } from '@/lib/train/templates';

/** A set while training: kg and reps as numbers (kg is 0 for bodyweight and time), ticked when done. */
export type LiveSet = { kg: number; reps: number; done: boolean; warm?: boolean };
export type LiveExercise = { key: string; exerciseId?: string; name: string; track: Track; target?: string; rest: number; sets: LiveSet[] };
export type LiveWorkout = { startedAt: number; title: string; templateId?: string; routineId?: string; exercises: LiveExercise[]; active: number };

type Seed = { def: ExerciseDef; item?: PlanItem; last?: LoggedSet[] | null; level?: Level };

type LiveState = {
  live: LiveWorkout | null;
  /** When the rest timer ends (ms) and how long it was, or null when not resting. */
  restEnd: number | null;
  restTotal: number;
  start: (w: { title: string; templateId?: string; routineId?: string; seeds: Seed[] }) => void;
  addExercise: (seed: Seed) => void;
  removeExercise: (key: string) => void;
  setActive: (i: number) => void;
  updateSet: (key: string, i: number, patch: Partial<LiveSet>) => void;
  addSet: (key: string) => void;
  removeSet: (key: string, i: number) => void;
  /** Put a removed set back where it was (Undo). */
  insertSet: (key: string, i: number, set: LiveSet) => void;
  /** Tick or untick a set. Ticking starts the rest timer. */
  toggleSet: (key: string, i: number) => void;
  addRest: (secs: number) => void;
  skipRest: () => void;
  discard: () => void;
};

const DEFAULT_REST = 90;
let seq = 0;
const newKey = () => `e${Date.now().toString(36)}${(seq++).toString(36)}`;

/** The sets to start with: last time's numbers set by set, or the target reps and no weight. */
export function seedSets(seed: Seed): LiveSet[] {
  const n = seed.item ? setsFor(seed.item, seed.level ?? 'intermediate') : Math.max(1, Math.min(6, seed.last?.filter((s) => !s.warm).length || 3));
  const last = seed.last?.filter((s) => !s.warm) ?? [];
  const reps = seed.item ? firstNumber(seed.item.reps) : 0;
  return Array.from({ length: n }, (_, i) => {
    const prev = last[i] ?? last[last.length - 1];
    return { kg: seed.def.track === 'weight' ? (prev?.kg ?? 0) : 0, reps: prev?.reps || reps || (seed.def.track === 'time' ? 30 : 10), done: false };
  });
}

const toLive = (seed: Seed): LiveExercise => ({
  key: newKey(),
  exerciseId: seed.def.id,
  name: seed.def.name,
  track: seed.def.track,
  target: seed.item ? `${setsFor(seed.item, seed.level ?? 'intermediate')} × ${seed.item.reps}${seed.def.track === 'time' ? ' s' : ''}` : undefined,
  rest: seed.item?.rest ?? DEFAULT_REST,
  sets: seedSets(seed),
});

/**
 * Did the exercises change from the saved workout this session started from (added, removed or
 * reordered)? Then Finish offers to keep the change.
 */
export function changedFrom(w: Pick<LiveWorkout, 'exercises'>, items: { exerciseId: string }[]): boolean {
  const now = w.exercises.map((e) => e.exerciseId ?? '');
  return now.length !== items.length || now.some((id, i) => id !== items[i]!.exerciseId);
}

/** The workout as it will be saved: done sets with reps only, exercises with at least one. */
export function finishedExercises(w: LiveWorkout): LoggedExercise[] {
  return w.exercises
    .map((e) => summarise(e.name, e.sets.filter((s) => s.done && s.reps > 0).map((s) => ({ kg: s.kg, reps: s.reps, ...(s.warm ? { warm: true } : null) })), e.exerciseId))
    .filter((e) => e.log && e.log.some((s) => !s.warm));
}

/** The workout in progress. Kept on the phone so closing the app does not lose it; not synced until saved. */
export const useLiveWorkout = create<LiveState>()(
  persist(
    (set, get) => {
      const mapEx = (key: string, f: (e: LiveExercise) => LiveExercise) => {
        const w = get().live;
        if (w) set({ live: { ...w, exercises: w.exercises.map((e) => (e.key === key ? f(e) : e)) } });
      };
      return {
        live: null,
        restEnd: null,
        restTotal: 0,

        start: ({ title, templateId, routineId, seeds }) =>
          set({ live: { startedAt: Date.now(), title: title.slice(0, 40), templateId, routineId, exercises: seeds.map(toLive), active: 0 }, restEnd: null, restTotal: 0 }),

        addExercise: (seed) => {
          const w = get().live;
          if (!w) return;
          set({ live: { ...w, exercises: [...w.exercises, toLive(seed)].slice(0, 20), active: Math.min(w.exercises.length, 19) } });
        },
        removeExercise: (key) => {
          const w = get().live;
          if (!w) return;
          const exercises = w.exercises.filter((e) => e.key !== key);
          set({ live: { ...w, exercises, active: Math.min(w.active, Math.max(0, exercises.length - 1)) } });
        },
        setActive: (i) => {
          const w = get().live;
          if (w) set({ live: { ...w, active: i } });
        },
        updateSet: (key, i, patch) => mapEx(key, (e) => ({ ...e, sets: e.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) })),
        addSet: (key) =>
          mapEx(key, (e) => {
            const prev = e.sets[e.sets.length - 1];
            return { ...e, sets: [...e.sets, { kg: prev?.kg ?? 0, reps: prev?.reps ?? 10, done: false }].slice(0, 15) };
          }),
        removeSet: (key, i) => mapEx(key, (e) => (e.sets.length > 1 ? { ...e, sets: e.sets.filter((_, j) => j !== i) } : e)),
        insertSet: (key, i, s) => mapEx(key, (e) => ({ ...e, sets: [...e.sets.slice(0, i), s, ...e.sets.slice(i)].slice(0, 15) })),
        toggleSet: (key, i) => {
          const w = get().live;
          const e = w?.exercises.find((x) => x.key === key);
          const s = e?.sets[i];
          if (!w || !e || !s) return;
          mapEx(key, (x) => ({ ...x, sets: x.sets.map((y, j) => (j === i ? { ...y, done: !y.done } : y)) }));
          if (!s.done && e.rest > 0) set({ restEnd: Date.now() + e.rest * 1000, restTotal: e.rest });
          else if (s.done) set({ restEnd: null });
          // All sets of this exercise done: move on to the next unfinished one.
          const after = get().live!;
          const cur = after.exercises.findIndex((x) => x.key === key);
          if (after.exercises[cur]?.sets.every((y) => y.done)) {
            const next = after.exercises.findIndex((x, j) => j > cur && x.sets.some((y) => !y.done));
            if (next >= 0) set({ live: { ...after, active: next } });
          }
        },
        addRest: (secs) => {
          const end = get().restEnd;
          if (end) set({ restEnd: end + secs * 1000, restTotal: get().restTotal + secs });
        },
        skipRest: () => set({ restEnd: null }),
        discard: () => set({ live: null, restEnd: null, restTotal: 0 }),
      };
    },
    { name: 'kairo-live-workout', storage: persistStorage(), version: 1 },
  ),
);
