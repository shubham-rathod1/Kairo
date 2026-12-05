import { router } from 'expo-router';

import { exerciseByName, findExercise, type ExerciseDef } from '@/lib/train/catalog';
import { lastTime, type LoggedWorkout } from '@/lib/train/sets';
import { findTemplate, levelOf, type Level, type PlanItem } from '@/lib/train/templates';
import { useGame } from '@/store/game';
import { useLiveWorkout } from '@/store/live-workout';
import { useLogs, visible } from '@/store/logs';
import { useTrain, type Routine } from '@/store/train';

/** The level templates open on: the one picked on a template, or the profile's training level. */
export const currentLevel = (): Level => useTrain.getState().level ?? levelOf(useGame.getState().profile?.trainingLevel);

export const allWorkouts = () => visible(useLogs.getState().workouts) as LoggedWorkout[];

/** A built-in or custom exercise by id, else by name (older logs), else a plain weight-and-reps move. */
export function resolveExercise(id: string | undefined, name: string): ExerciseDef {
  const custom = useTrain.getState().custom;
  return findExercise(id, custom) ?? exerciseByName(name, custom) ?? { id: '', name, muscle: 'Legs', equipment: 'Other', track: 'weight', tips: [], swaps: [] };
}

function seedsOf(items: PlanItem[], level: Level) {
  const custom = useTrain.getState().custom;
  const workouts = allWorkouts();
  return items.flatMap((item) => {
    const def = findExercise(item.exerciseId, custom);
    return def ? [{ def, item, level, last: lastTime(workouts, def.name, def.id) }] : [];
  });
}

/** Opens the live workout. A workout already running is shown instead of being replaced. */
function open() {
  router.push('/workout');
}

export function startTemplate(id: string, level = currentLevel()) {
  const t = findTemplate(id);
  if (!t) return;
  if (!useLiveWorkout.getState().live) useLiveWorkout.getState().start({ title: t.name, templateId: t.id, seeds: seedsOf(t.items, level) });
  open();
}

export function startRoutine(r: Routine) {
  if (!useLiveWorkout.getState().live) useLiveWorkout.getState().start({ title: r.name, routineId: r.id, templateId: r.templateId, seeds: seedsOf(r.items, 'intermediate') });
  open();
}

export function startEmpty(title = 'Workout') {
  if (!useLiveWorkout.getState().live) useLiveWorkout.getState().start({ title, seeds: [] });
  open();
}

/** Adds an exercise to the running workout with last time's numbers. */
export function addToLive(def: ExerciseDef) {
  useLiveWorkout.getState().addExercise({ def, last: lastTime(allWorkouts(), def.name, def.id) });
}
