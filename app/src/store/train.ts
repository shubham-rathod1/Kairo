import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/persist-storage';
import type { Plan } from '@/lib/plan/types';
import { cleanExerciseName, exerciseKey, type ExerciseDef } from '@/lib/train/catalog';
import type { Unit } from '@/lib/train/sets';
import { findTemplate, templateForName, type Level, type PlanItem } from '@/lib/train/templates';

/** One day of the user's split: a day template, one of their own workouts, or just a name (older plans). */
export type SplitDay = { name: string; templateId?: string; routineId?: string };
/** A workout the user built or saved from a template (My workouts). */
export type Routine = { id: string; name: string; items: PlanItem[]; templateId?: string; lastDone?: number };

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
  at: number;
};

type TrainState = TrainSetup & {
  dirty: boolean;
  setSplit: (split: SplitDay[] | null, daysPerWeek?: number | null) => void;
  setUnit: (unit: Unit) => void;
  setLevel: (level: Level) => void;
  saveRoutine: (r: Omit<Routine, 'id'> & { id?: string }) => Routine;
  removeRoutine: (id: string) => void;
  markRoutineDone: (id: string) => void;
  addCustom: (e: Omit<ExerciseDef, 'id' | 'custom' | 'swaps' | 'tips'> & { note?: string }) => ExerciseDef;
  applyRemote: (remote: Partial<TrainSetup> | undefined) => void;
  markClean: (at: number) => void;
  reset: () => void;
};

const empty: TrainSetup = { split: null, daysPerWeek: null, routines: [], custom: [], unit: 'kg', level: null, at: 0 };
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
        const routine: Routine = { ...r, id: r.id ?? newId('r'), name: r.name.trim().slice(0, 40) || 'My workout', items: r.items.slice(0, 20) };
        const rest = get().routines.filter((x) => x.id !== routine.id);
        set({ routines: [routine, ...rest].slice(0, MAX_ROUTINES), ...touched() });
        return routine;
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

export const trainOf = (s: TrainSetup): TrainSetup => ({ split: s.split, daysPerWeek: s.daysPerWeek, routines: s.routines, custom: s.custom, unit: s.unit, level: s.level, at: s.at });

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

/** The plan with the user's split and days a week, for the quest list and reminders (they read plan.training). */
export function withUserTraining<P extends Pick<Plan, 'training'>>(plan: P, setup: Pick<TrainSetup, 'split' | 'daysPerWeek'>): P {
  if (!setup.split?.length && !setup.daysPerWeek) return plan;
  return {
    ...plan,
    training: {
      daysPerWeek: setup.daysPerWeek ?? plan.training.daysPerWeek,
      split: setup.split?.length ? setup.split.map((d) => d.name) : plan.training.split,
    },
  };
}

/** What a split day opens: its routine, or its template, or the template its name suggests. */
export function dayTarget(day: SplitDay | undefined, routines: Routine[]): { kind: 'routine'; routine: Routine } | { kind: 'template'; id: string } | null {
  if (!day) return null;
  const r = day.routineId ? routines.find((x) => x.id === day.routineId) : undefined;
  if (r) return { kind: 'routine', routine: r };
  const t = findTemplate(day.templateId) ?? templateForName(day.name);
  return t ? { kind: 'template', id: t.id } : null;
}
