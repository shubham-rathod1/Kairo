import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/persist-storage';
import type { Plan } from '@/lib/plan/types';
import { cleanExerciseName, exerciseKey, type ExerciseDef } from '@/lib/train/catalog';
import type { Unit } from '@/lib/train/sets';
import { findTemplate, isRestName, setsFor, templateForName, type DayTemplate, type Level, type PlanItem } from '@/lib/train/templates';
import { seedFromSplit, setWorkoutDay } from '@/lib/train/week';

/** One day of the user's split: a day template, one of their own workouts, or just a name (older plans). */
export type SplitDay = { name: string; templateId?: string; routineId?: string };
/**
 * A workout in My workouts: one the user built, or a copy of a Kairo template (templateId) that they can
 * change. `days`: the weekdays it is done on (Monday is bit 0); one workout per day.
 */
export type Routine = { id: string; name: string; items: PlanItem[]; templateId?: string; lastDone?: number; days?: number };

/** The part that syncs, inside the progress record (kind "state", id "game") as `train`. Newer `at` wins. */
export type TrainSetup = {
  /** Null: Kairo's suggested split from the plan. The user can pick any template for any day. */
  split: SplitDay[] | null;
  /** Null: the plan's days per week. */
  daysPerWeek: number | null;
  routines: Routine[];
  custom: ExerciseDef[];
  unit: Unit;
  /** Null: from the training level in the profile. */
  level: Level | null;
  /** True once the week (workouts with days) was set up, from the older split or by the user. */
  seeded?: boolean;
  at: number;
};

type TrainState = TrainSetup & {
  dirty: boolean;
  setSplit: (split: SplitDay[] | null, daysPerWeek?: number | null) => void;
  setUnit: (unit: Unit) => void;
  setLevel: (level: Level) => void;
  saveRoutine: (r: Omit<Routine, 'id'> & { id?: string }) => Routine;
  /** Change one workout in place (name, items, days...). */
  patchRoutine: (id: string, patch: Partial<Omit<Routine, 'id'>>) => void;
  /** A Kairo template as the user's own workout; the copy already in My workouts if there is one. */
  copyTemplate: (t: DayTemplate, level: Level) => Routine;
  /** Turn a weekday on or off for a workout. Returns the workout that had that day before, if any. */
  setDay: (id: string, day: number, on: boolean) => Routine | null;
  /** Save the week worked out from the older split (see weekRoutines), once. */
  seedWeek: (routines: Routine[]) => void;
  removeRoutine: (id: string) => void;
  markRoutineDone: (id: string) => void;
  addCustom: (e: Omit<ExerciseDef, 'id' | 'custom' | 'swaps' | 'tips'> & { note?: string }) => ExerciseDef;
  applyRemote: (remote: Partial<TrainSetup> | undefined) => void;
  markClean: (at: number) => void;
  reset: () => void;
};

const empty: TrainSetup = { split: null, daysPerWeek: null, routines: [], custom: [], unit: 'kg', level: null, seeded: false, at: 0 };
const MAX_ITEMS = 20;
const MAX_ROUTINES = 30;
const MAX_CUSTOM = 100;
const touched = () => ({ at: Date.now(), dirty: true });
const newId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Train settings and the user's own workouts and exercises. Saved on the phone and synced. */
export const useTrain = create<TrainState>()(
  persist(
    (set, get) => ({
      ...empty,
      dirty: false,

      setSplit: (split, daysPerWeek) => set({ split: split?.length ? split.slice(0, 7) : null, ...(daysPerWeek !== undefined ? { daysPerWeek } : null), ...touched() }),
      setUnit: (unit) => set({ unit, ...touched() }),
      setLevel: (level) => set({ level, ...touched() }),

      saveRoutine: (r) => {
        const routine: Routine = { ...r, id: r.id ?? newId('r'), name: r.name.trim().slice(0, 40) || 'My workout', items: r.items.slice(0, MAX_ITEMS) };
        const list = get().routines;
        // An edit keeps its place in the list; a new workout goes first.
        const routines = list.some((x) => x.id === routine.id) ? list.map((x) => (x.id === routine.id ? routine : x)) : [routine, ...list];
        set({ routines: routines.slice(0, MAX_ROUTINES), ...touched() });
        return routine;
      },
      patchRoutine: (id, patch) => {
        if (!get().routines.some((r) => r.id === id)) return;
        const clean = { ...patch, ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 40) || 'My workout' } : null), ...(patch.items ? { items: patch.items.slice(0, MAX_ITEMS) } : null) };
        set({ routines: get().routines.map((r) => (r.id === id ? { ...r, ...clean } : r)), ...touched() });
      },
      copyTemplate: (t, level) => {
        const have = get().routines.find((r) => r.templateId === t.id);
        if (have) return have;
        const taken = new Set(get().routines.map((r) => r.id));
        return get().saveRoutine({ id: taken.has(`t-${t.id}`) ? undefined : `t-${t.id}`, name: t.name, templateId: t.id, items: templateItems(t, level) });
      },
      setDay: (id, day, on) => {
        const { workouts, movedFrom } = setWorkoutDay(get().routines, id, day, on);
        set({ routines: workouts, seeded: true, ...touched() });
        return movedFrom;
      },
      seedWeek: (routines) => {
        if (get().seeded) return;
        set({ routines: routines.slice(0, MAX_ROUTINES), seeded: true, ...touched() });
      },
      removeRoutine: (id) => {
        const split = get().split?.map((d) => (d.routineId === id ? { name: d.name } : d)) ?? null;
        set({ routines: get().routines.filter((r) => r.id !== id), split, ...touched() });
      },
      markRoutineDone: (id) => set({ routines: get().routines.map((r) => (r.id === id ? { ...r, lastDone: Date.now() } : r)), ...touched() }),

      addCustom: (e) => {
        const name = cleanExerciseName(e.name);
        const same = get().custom.find((c) => exerciseKey(c.name) === exerciseKey(name));
        if (same) return same;
        const def: ExerciseDef = { id: newId('c'), name, muscle: e.muscle, equipment: e.equipment, track: e.track, tips: [], swaps: [], custom: true, ...(e.note?.trim() ? { note: e.note.trim().slice(0, 200) } : null) };
        set({ custom: [def, ...get().custom].slice(0, MAX_CUSTOM), ...touched() });
        return def;
      },

      applyRemote: (remote) => {
        if (!remote || !remote.at || remote.at <= get().at) return;
        set({ ...empty, ...remote, dirty: false });
      },
      markClean: (at) => {
        if (get().at === at) set({ dirty: false });
      },
      reset: () => set({ ...empty, dirty: false }),
    }),
    { name: 'kairo-train', storage: persistStorage(), version: 1 },
  ),
);

export const trainOf = (s: TrainSetup): TrainSetup => ({ split: s.split, daysPerWeek: s.daysPerWeek, routines: s.routines, custom: s.custom, unit: s.unit, level: s.level, seeded: s.seeded, at: s.at });

/** A template's moves with the sets for a level, as a workout's items. */
export const templateItems = (t: DayTemplate, level: Level): PlanItem[] => t.items.map((it) => ({ ...it, sets: setsFor(it, level) }));

/** Kairo's suggested split from the plan, each day matched to a template where one fits. */
export function suggestedSplit(plan: Pick<Plan, 'training'> | null): SplitDay[] {
  return (plan?.training.split ?? []).map((name) => {
    const t = templateForName(name);
    return t ? { name, templateId: t.id } : { name };
  });
}

/** The split in use: the user's own, or Kairo's suggestion. */
export function activeSplit(setup: Pick<TrainSetup, 'split'>, plan: Pick<Plan, 'training'> | null): SplitDay[] {
  return setup.split?.length ? setup.split : suggestedSplit(plan);
}

/**
 * The user's workouts with their days. Before the week is set up (older installs, new accounts), the
 * days come from the older split (the user's own, or Kairo's suggestion): each training day becomes a
 * workout (a template copy where one fits) on spread-out weekdays. Pure: the Train tab saves it once
 * with seedWeek, and quests and reminders read the same result before that.
 */
export function weekRoutines(setup: Pick<TrainSetup, 'split' | 'daysPerWeek' | 'routines' | 'seeded'>, plan: Pick<Plan, 'training'> | null, level: Level): Routine[] {
  if (setup.seeded || setup.routines.some((r) => r.days)) return setup.routines;
  const split = activeSplit(setup, plan).map((d) => ({ ...d, rest: isRestName(d.name) }));
  const perWeek = setup.daysPerWeek ?? plan?.training.daysPerWeek ?? split.filter((d) => !d.rest).length;
  return seedFromSplit(split, setup.routines, perWeek, (d) => {
    const t = findTemplate(d.templateId) ?? templateForName(d.name);
    if (!t || t.days || t.id === 'rest') return null;
    return { id: `t-${t.id}`, name: d.templateId ? t.name : d.name.slice(0, 40), templateId: t.id, items: templateItems(t, level) };
  });
}
