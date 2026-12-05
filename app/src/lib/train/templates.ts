/**
 * Day templates for Train (Leg day, Chest, Push Pull Legs...): what to do, how many sets per level, rest,
 * and a short guide. Pure and import-free (photos are named, screens map them) so it runs under node --test.
 */

export type Level = 'beginner' | 'intermediate' | 'advanced';
export const LEVELS: { value: Level; label: string }[] = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

export type TemplateTag = 'gym' | 'home' | 'plan';
/** Keys of PHOTOS in lib/photos. */
export type PhotoName = 'barbell' | 'press' | 'dumbbells' | 'gymrack' | 'barbellSq' | 'pressSq' | 'runners' | 'meditate' | 'tileBody';

/** One move in a template or a saved workout. `sets` is the intermediate count; `rest` is in seconds. */
export type PlanItem = { exerciseId: string; sets: number; reps: string; rest: number };
export type GuideItem = { title: string; body: string; icon: 'flame' | 'flag' | 'clock' | 'eye' | 'heart' };

export type DayTemplate = {
  id: string;
  name: string;
  tag: TemplateTag;
  focus: string;
  muscles: string[];
  photo: PhotoName;
  items: PlanItem[];
  guide: GuideItem[];
  /** A multi-day plan (Push Pull Legs): the days, by template id. Shown under Plans. */
  days?: string[];
  /** Used by plans and AI splits but not listed on its own. */
  hidden?: boolean;
};

const i = (exerciseId: string, sets: number, reps: string, rest: number): PlanItem => ({ exerciseId, sets, reps, rest });

const guide = (warm: string, mistakes: string, after: string): GuideItem[] => [
  { title: 'Warm up, 5–8 minutes', body: warm, icon: 'flame' },
  { title: 'How heavy?', body: 'Pick a weight where the last 2 reps feel hard but your form stays clean. Hit the top of the rep range on every set? Add the smallest step next time (2.5 kg or 5 lb).', icon: 'flag' },
  { title: 'Rest', body: 'Big lifts: 2–3 minutes. Smaller moves: 60–90 seconds. Kairo starts the rest timer when you tick a set.', icon: 'clock' },
  { title: 'Common mistakes', body: mistakes, icon: 'eye' },
  { title: 'After', body: after, icon: 'heart' },
];

export const TEMPLATES: DayTemplate[] = [
  {
    id: 'legs', name: 'Leg day', tag: 'gym', focus: 'Quads, glutes, hamstrings', muscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves'], photo: 'barbell',
    items: [i('back-squat', 4, '6–8', 150), i('romanian-deadlift', 3, '8–10', 120), i('leg-press', 3, '10–12', 90), i('walking-lunge', 3, '10 each leg', 90), i('leg-curl', 3, '12', 60), i('calf-raise', 4, '12–15', 60)],
    guide: guide('Easy bike or brisk walk, then 10 bodyweight squats and leg swings. Do 1–2 light sets of squats before your working sets.', 'Knees caving in, heels lifting, rounding your back on deadlifts. Lower the weight before you lose form.', 'Walk for 5 minutes and stretch quads and hamstrings. Eat some protein in the next few hours. Give legs 48 hours before training them hard again.'),
  },
  {
    id: 'chest', name: 'Chest', tag: 'gym', focus: 'Chest, front delts, triceps', muscles: ['Chest', 'Front delts', 'Triceps'], photo: 'press',
    items: [i('bench-press', 4, '6–8', 150), i('incline-db-press', 3, '8–10', 120), i('chest-fly', 3, '12', 60), i('dip', 3, '8–12', 90), i('triceps-pushdown', 3, '12', 60)],
    guide: guide('Arm circles, band pull-aparts, then 2 light sets of bench press.', 'Bouncing the bar off your chest, flaring elbows to 90°, lifting your hips off the bench.', 'Stretch chest in a doorway for 30 seconds each side. Rest chest 48 hours.'),
  },
  {
    id: 'back', name: 'Back', tag: 'gym', focus: 'Lats, upper back, biceps', muscles: ['Lats', 'Upper back', 'Biceps'], photo: 'gymrack',
    items: [i('pull-up', 3, '6–10', 120), i('barbell-row', 4, '8–10', 120), i('lat-pulldown', 3, '10–12', 90), i('seated-row', 3, '10–12', 90), i('face-pull', 3, '15', 60)],
    guide: guide('Row machine or brisk walk, then band pull-aparts and dead hangs.', 'Yanking with your lower back, shrugging the shoulders up, cutting reps short.', "Hang from a bar for 20 seconds, then child's pose. Rest back 48 hours."),
  },
  {
    id: 'shoulders', name: 'Shoulders', tag: 'gym', focus: 'All three delt heads', muscles: ['Front delts', 'Side delts', 'Rear delts'], photo: 'pressSq',
    items: [i('overhead-press', 4, '6–8', 150), i('db-shoulder-press', 3, '8–10', 90), i('lateral-raise', 4, '12–15', 60), i('rear-delt-fly', 3, '15', 60), i('face-pull', 3, '15', 60)],
    guide: guide('Arm circles, band dislocates, then a light set of each press.', 'Arching your lower back on presses, swinging lateral raises, going too heavy on small moves.', 'Cross-body shoulder stretch, 30 seconds each side.'),
  },
  {
    id: 'arms', name: 'Arms', tag: 'home', focus: 'Biceps, triceps, forearms', muscles: ['Biceps', 'Triceps', 'Forearms'], photo: 'dumbbells',
    items: [i('db-curl', 3, '10–12', 60), i('overhead-triceps', 3, '10–12', 60), i('hammer-curl', 3, '12', 60), i('bench-dip', 3, '10–15', 60), i('wrist-curl', 2, '15', 45), i('farmer-carry', 3, '40', 60)],
    guide: guide('Light curls and pushdowns, 15 reps each.', 'Swinging the weight, moving the elbows, rushing the way down.', 'Stretch wrists and forearms. Arms recover fast: 48 hours is plenty.'),
  },
  {
    id: 'ppl', name: 'Push Pull Legs', tag: 'plan', focus: 'A full week, rotates itself', muscles: ['Push', 'Pull', 'Legs'], photo: 'press',
    items: [], days: ['push', 'pull', 'legs'],
    guide: guide('Each day starts with 5 minutes of easy cardio and light sets of the first lift.', 'Skipping the leg day, adding weight before the reps are there.', 'Run it twice a week for 6 days, or once for 3 days. Rest at least one day a week.'),
  },
  {
    id: 'full-body', name: 'Full body', tag: 'home', focus: 'Best for 2–3 days a week', muscles: ['Legs', 'Chest', 'Back', 'Core'], photo: 'tileBody',
    items: [i('goblet-squat', 3, '10–12', 90), i('push-up', 3, '8–15', 90), i('db-row', 3, '10–12', 90), i('db-rdl', 3, '10–12', 90), i('db-shoulder-press', 3, '10', 90), i('plank', 3, '30–45', 60)],
    guide: guide('March in place or jumping jacks for 3 minutes, then 10 bodyweight squats and 10 push-ups.', 'Rushing between moves, half reps, holding your breath on the plank.', 'Walk for 5 minutes. Leave a day between full-body sessions.'),
  },
  {
    id: 'rest', name: 'Rest & mobility', tag: 'home', focus: 'Stretch, walk, recover', muscles: ['Hips', 'Spine', 'Hamstrings'], photo: 'meditate',
    items: [i('brisk-walk', 1, '600', 0), i('cat-cow', 2, '10', 15), i('worlds-greatest-stretch', 2, '5 each side', 15), i('hip-flexor-stretch', 2, '45', 15), i('hamstring-stretch', 2, '45', 15), i('thoracic-rotation', 2, '8 each side', 15), i('glute-bridge', 2, '15', 30), i('childs-pose', 1, '60', 0)],
    guide: guide('Start with the walk: it is the warm-up.', 'Forcing a stretch into pain. A gentle pull is enough.', 'Drink water and sleep well. Rest days are when muscle grows.'),
  },
  // Used by Push Pull Legs and by Kairo's suggested splits.
  {
    id: 'push', name: 'Push', tag: 'gym', focus: 'Chest, shoulders, triceps', muscles: ['Chest', 'Shoulders', 'Triceps'], photo: 'press', hidden: true,
    items: [i('bench-press', 4, '6–8', 150), i('overhead-press', 3, '8–10', 120), i('incline-db-press', 3, '10', 90), i('lateral-raise', 3, '12–15', 60), i('triceps-pushdown', 3, '12', 60)],
    guide: guide('Arm circles and 2 light sets of bench press.', 'Flared elbows, arching on the overhead press.', 'Doorway chest stretch, 30 seconds each side.'),
  },
  {
    id: 'pull', name: 'Pull', tag: 'gym', focus: 'Back, rear delts, biceps', muscles: ['Back', 'Rear delts', 'Biceps'], photo: 'gymrack', hidden: true,
    items: [i('deadlift', 3, '5', 180), i('pull-up', 3, '6–10', 120), i('barbell-row', 3, '8–10', 120), i('face-pull', 3, '15', 60), i('db-curl', 3, '10–12', 60)],
    guide: guide('Light rows and 2 warm-up sets of deadlift.', 'Rounding your back on deadlifts, swinging curls.', 'Dead hang for 20 seconds, then a hamstring stretch.'),
  },
  {
    id: 'upper', name: 'Upper body', tag: 'gym', focus: 'Chest, back, shoulders, arms', muscles: ['Chest', 'Back', 'Shoulders', 'Arms'], photo: 'pressSq', hidden: true,
    items: [i('bench-press', 3, '6–8', 150), i('barbell-row', 3, '8–10', 120), i('db-shoulder-press', 3, '10', 90), i('lat-pulldown', 3, '10–12', 90), i('db-curl', 2, '12', 60), i('triceps-pushdown', 2, '12', 60)],
    guide: guide('Arm circles, band pull-aparts, a light set of bench and row.', 'Rushing the rows, bouncing the bench.', 'Stretch chest and lats, 30 seconds each.'),
  },
  {
    id: 'lower', name: 'Lower body', tag: 'gym', focus: 'Quads, glutes, hamstrings, core', muscles: ['Quads', 'Glutes', 'Hamstrings', 'Core'], photo: 'barbellSq', hidden: true,
    items: [i('back-squat', 3, '6–8', 150), i('romanian-deadlift', 3, '8–10', 120), i('bulgarian-split-squat', 3, '8 each leg', 90), i('leg-curl', 3, '12', 60), i('calf-raise', 3, '15', 60), i('plank', 3, '45', 60)],
    guide: guide('Easy bike, leg swings and light squats.', 'Knees caving in, heels lifting.', 'Walk 5 minutes, then stretch quads and hips.'),
  },
  {
    id: 'cardio', name: 'Walk or easy cardio', tag: 'home', focus: 'Heart, recovery', muscles: ['Cardio'], photo: 'runners', hidden: true,
    items: [i('brisk-walk', 1, '1800', 0)],
    guide: guide('Start slow for the first 5 minutes.', 'Going too hard: you should be able to talk.', 'Stretch calves and hips.'),
  },
];

const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));
export const findTemplate = (id: string | undefined) => (id ? BY_ID.get(id) : undefined);

/** The templates listed under Day templates for a filter. Plans also show under Gym. */
export function listTemplates(filter: 'all' | TemplateTag): DayTemplate[] {
  return TEMPLATES.filter((t) => !t.hidden && (filter === 'all' || t.tag === filter || (filter === 'gym' && t.tag === 'plan')));
}

const LEVEL_DELTA: Record<Level, number> = { beginner: -1, intermediate: 0, advanced: 1 };

/** Sets for a level: one fewer for beginners, one more for advanced, never under 1 (2 for multi-set moves). */
export function setsFor(item: PlanItem, level: Level): number {
  if (item.sets <= 1) return item.sets;
  return Math.max(2, item.sets + LEVEL_DELTA[level]);
}

/** Rough minutes: about 45 seconds a set plus its rest, plus 5 minutes to warm up, rounded to 5. Time moves count their time. */
export function minutesFor(items: PlanItem[], level: Level, timed: (exerciseId: string) => boolean = () => false): number {
  let secs = 300;
  for (const it of items) {
    const sets = setsFor(it, level);
    const work = timed(it.exerciseId) ? Number.parseInt(it.reps, 10) || 45 : 45;
    secs += sets * (work + it.rest);
  }
  return Math.max(10, Math.round(secs / 60 / 5) * 5);
}

export const totalSets = (items: PlanItem[], level: Level) => items.reduce((n, it) => n + setsFor(it, level), 0);

/** The level the app starts the template on, from the user's training level. */
export function levelOf(trainingLevel: string | undefined): Level {
  return trainingLevel === 'advanced' ? 'advanced' : trainingLevel === 'intermediate' ? 'intermediate' : 'beginner';
}

/** "Rest" or "Rest & mobility" days in a split do not count as training. */
export const isRestName = (name: string) => /^rest\b/i.test(name.trim());

/** Kairo's suggested split names ("Upper", "Full body A", "Walk 30 min") mapped to a template. */
export function templateForName(name: string): DayTemplate | undefined {
  const n = name.toLowerCase();
  const pick = (id: string) => BY_ID.get(id);
  if (/^rest\b|mobility|stretch|yoga/.test(n)) return pick('rest');
  if (/walk|cardio|run|jog|cycle|bike|swim/.test(n)) return pick('cardio');
  if (/full/.test(n)) return pick('full-body');
  if (/upper/.test(n)) return pick('upper');
  if (/lower/.test(n)) return pick('lower');
  if (/push/.test(n)) return pick('push');
  if (/pull/.test(n)) return pick('pull');
  if (/leg|squat/.test(n)) return pick('legs');
  if (/chest/.test(n)) return pick('chest');
  if (/back/.test(n)) return pick('back');
  if (/shoulder/.test(n)) return pick('shoulders');
  if (/arm|bicep|tricep/.test(n)) return pick('arms');
  return undefined;
}
