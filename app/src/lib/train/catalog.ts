/**
 * Built-in exercises for Train: name, main muscle, equipment, what a set tracks, short form tips and
 * swaps. Pure and import-free so it runs under `node --test`. Demo media lives in ./media (pluggable):
 * when an exercise has a demo, screens show the looping demo and no text tips.
 */

export const MUSCLES = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Mobility'] as const;
export type Muscle = (typeof MUSCLES)[number];

export const EQUIPMENT = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell', 'Band', 'Other'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

/** What one set records: weight and reps, reps only (bodyweight), or time in seconds. */
export type Track = 'weight' | 'reps' | 'time';
export const TRACKS: { value: Track; label: string }[] = [
  { value: 'weight', label: 'Weight × reps' },
  { value: 'reps', label: 'Reps only' },
  { value: 'time', label: 'Time' },
];

export type ExerciseDef = {
  id: string;
  name: string;
  muscle: Muscle;
  equipment: Equipment;
  track: Track;
  /** Shown only while the exercise has no demo. */
  tips: string[];
  swaps: string[];
  /** The user's own exercise (Add exercise > Create). */
  custom?: boolean;
  note?: string;
};

const ex = (id: string, name: string, muscle: Muscle, equipment: Equipment, track: Track, tips: string[], swaps: string[] = []): ExerciseDef => ({ id, name, muscle, equipment, track, tips, swaps });

export const EXERCISES: ExerciseDef[] = [
  // Legs
  ex('back-squat', 'Back squat', 'Legs', 'Barbell', 'weight', ['Feet shoulder width, toes slightly out', 'Brace, then sit down between your heels', 'Knees track over toes, stand up through mid-foot'], ['Goblet squat', 'Leg press']),
  ex('goblet-squat', 'Goblet squat', 'Legs', 'Dumbbell', 'weight', ['Hold the weight at your chest', 'Sit straight down, elbows inside the knees', 'Chest stays up'], ['Bodyweight squat', 'Back squat']),
  ex('bodyweight-squat', 'Bodyweight squat', 'Legs', 'Bodyweight', 'reps', ['Arms forward for balance', 'Hips back and down to a comfortable depth', 'Heels stay on the floor'], ['Goblet squat']),
  ex('romanian-deadlift', 'Romanian deadlift', 'Legs', 'Barbell', 'weight', ['Soft knees, push your hips back', 'Bar stays close to your legs', 'Stop when you feel the hamstring stretch'], ['Dumbbell Romanian deadlift', 'Good morning']),
  ex('db-rdl', 'Dumbbell Romanian deadlift', 'Legs', 'Dumbbell', 'weight', ['Dumbbells slide down the front of your legs', 'Flat back, hips back', 'Squeeze your glutes to stand'], ['Romanian deadlift']),
  ex('deadlift', 'Deadlift', 'Back', 'Barbell', 'weight', ['Bar over mid-foot', 'Flat back, chest up, pull the slack out', 'Push the floor away, then lock hips and knees together'], ['Trap bar deadlift', 'Romanian deadlift']),
  ex('leg-press', 'Leg press', 'Legs', 'Machine', 'weight', ['Lower back stays on the pad', 'Lower until knees reach about 90°', "Don't lock your knees at the top"], ['Hack squat', 'Split squat']),
  ex('walking-lunge', 'Walking lunge', 'Legs', 'Dumbbell', 'weight', ['Long step, back knee nearly touches the floor', 'Keep your chest up', 'Count each leg'], ['Reverse lunge', 'Step-up']),
  ex('bulgarian-split-squat', 'Bulgarian split squat', 'Legs', 'Dumbbell', 'weight', ['Back foot on a bench', 'Drop straight down', 'Front heel stays down'], ['Reverse lunge', 'Split squat']),
  ex('leg-curl', 'Leg curl', 'Legs', 'Machine', 'weight', ['Slow on the way down, 3 seconds', 'Hips stay flat on the pad'], ['Nordic curl', 'Ball leg curl']),
  ex('leg-extension', 'Leg extension', 'Legs', 'Machine', 'weight', ['Pause one second at the top', 'Control the way down'], ['Split squat']),
  ex('hip-thrust', 'Hip thrust', 'Legs', 'Barbell', 'weight', ['Upper back on a bench, chin tucked', 'Drive through your heels', 'Squeeze your glutes at the top'], ['Glute bridge']),
  ex('glute-bridge', 'Glute bridge', 'Legs', 'Bodyweight', 'reps', ['Feet close to your hips', 'Lift until hips and knees line up', 'Pause at the top'], ['Hip thrust']),
  ex('calf-raise', 'Standing calf raise', 'Legs', 'Machine', 'weight', ['Full stretch at the bottom', 'Pause one second at the top'], ['Seated calf raise', 'Single-leg calf raise']),
  // Chest
  ex('bench-press', 'Bench press', 'Chest', 'Barbell', 'weight', ['Shoulder blades back and down', 'Lower to mid-chest, elbows about 45°', 'Press up and slightly back'], ['Dumbbell bench press', 'Push-up']),
  ex('db-bench-press', 'Dumbbell bench press', 'Chest', 'Dumbbell', 'weight', ['Dumbbells over your chest', 'Lower until a stretch in the chest', 'Press up together'], ['Bench press', 'Push-up']),
  ex('incline-db-press', 'Incline dumbbell press', 'Chest', 'Dumbbell', 'weight', ['Bench at about 30°', 'Lower to upper chest', 'Press up without clanking'], ['Incline bench press']),
  ex('chest-fly', 'Cable chest fly', 'Chest', 'Cable', 'weight', ['Slight bend in the elbows', 'Hug a big tree', 'Squeeze, then open slowly'], ['Dumbbell fly', 'Pec deck']),
  ex('push-up', 'Push-up', 'Chest', 'Bodyweight', 'reps', ['Hands under shoulders, body in one line', 'Chest to just above the floor', 'Knees down if needed'], ['Incline push-up', 'Bench press']),
  ex('dip', 'Dip', 'Chest', 'Bodyweight', 'reps', ['Lean slightly forward for chest', 'Lower until shoulders are level with elbows', 'Use a band if needed'], ['Bench dip', 'Close-grip bench press']),
  // Back
  ex('pull-up', 'Pull-up', 'Back', 'Bodyweight', 'reps', ['Start from a dead hang', 'Pull your chest to the bar', 'Use a band or a machine if needed'], ['Lat pulldown', 'Chin-up']),
  ex('lat-pulldown', 'Lat pulldown', 'Back', 'Cable', 'weight', ['Lean back slightly', 'Pull the bar to your upper chest', 'Elbows down and back'], ['Pull-up', 'Band pulldown']),
  ex('barbell-row', 'Barbell row', 'Back', 'Barbell', 'weight', ['Hinge to about 45°, flat back', 'Pull to your lower ribs', 'Lower with control'], ['Dumbbell row', 'Seated cable row']),
  ex('db-row', 'Dumbbell row', 'Back', 'Dumbbell', 'weight', ['One hand and knee on a bench', 'Pull the dumbbell to your hip', 'Keep your shoulders square'], ['Barbell row', 'Band row']),
  ex('seated-row', 'Seated cable row', 'Back', 'Cable', 'weight', ['Sit tall', 'Pull to your belly button', 'Squeeze your shoulder blades'], ['Dumbbell row']),
  ex('face-pull', 'Face pull', 'Shoulders', 'Cable', 'weight', ['Rope at face height', 'Pull to your forehead, elbows high', 'Thumbs point back at the end'], ['Band pull-apart', 'Rear delt fly']),
  ex('back-extension', 'Back extension', 'Back', 'Bodyweight', 'reps', ['Hinge at the hips', 'Rise until your body is in one line', 'No over-arching'], ['Superman hold']),
  // Shoulders
  ex('overhead-press', 'Overhead press', 'Shoulders', 'Barbell', 'weight', ['Bar on your front shoulders', 'Squeeze glutes, press straight up', 'Head through at the top'], ['Dumbbell shoulder press']),
  ex('db-shoulder-press', 'Dumbbell shoulder press', 'Shoulders', 'Dumbbell', 'weight', ['Dumbbells at ear height', 'Press up without arching', 'Lower to ear height'], ['Overhead press', 'Pike push-up']),
  ex('lateral-raise', 'Lateral raise', 'Shoulders', 'Dumbbell', 'weight', ['Slight bend in the elbows', 'Raise to shoulder height', 'Lead with your elbows'], ['Cable lateral raise']),
  ex('rear-delt-fly', 'Rear delt fly', 'Shoulders', 'Dumbbell', 'weight', ['Hinge forward, flat back', 'Open your arms wide', 'Pause at the top'], ['Face pull']),
  ex('pike-push-up', 'Pike push-up', 'Shoulders', 'Bodyweight', 'reps', ['Hips high, body in an upside-down V', 'Lower your head between your hands'], ['Dumbbell shoulder press']),
  // Arms
  ex('db-curl', 'Dumbbell curl', 'Arms', 'Dumbbell', 'weight', ['Elbows stay at your sides', 'Turn palms up as you curl', 'Lower slowly'], ['Barbell curl', 'Cable curl']),
  ex('hammer-curl', 'Hammer curl', 'Arms', 'Dumbbell', 'weight', ['Palms face each other', 'Elbows still', 'No swinging'], ['Dumbbell curl']),
  ex('triceps-pushdown', 'Triceps pushdown', 'Arms', 'Cable', 'weight', ['Elbows pinned to your sides', 'Push down until arms are straight', 'Control the way up'], ['Bench dip', 'Overhead triceps extension']),
  ex('overhead-triceps', 'Overhead triceps extension', 'Arms', 'Dumbbell', 'weight', ['Elbows point up', 'Lower behind your head', 'Press up to straight arms'], ['Triceps pushdown']),
  ex('bench-dip', 'Bench dip', 'Arms', 'Bodyweight', 'reps', ['Hands on a bench behind you', 'Lower until elbows reach about 90°', 'Shoulders stay down'], ['Triceps pushdown']),
  ex('wrist-curl', 'Wrist curl', 'Arms', 'Dumbbell', 'weight', ['Forearms on your thighs', 'Curl the wrist only'], ['Farmer carry']),
  ex('farmer-carry', 'Farmer carry', 'Arms', 'Dumbbell', 'time', ['Heavy weights at your sides', 'Walk tall, short quick steps'], ['Dead hang']),
  // Core
  ex('plank', 'Plank', 'Core', 'Bodyweight', 'time', ['Elbows under shoulders', 'Body in one straight line', 'Squeeze glutes and belly'], ['Dead bug']),
  ex('dead-bug', 'Dead bug', 'Core', 'Bodyweight', 'reps', ['Lower back pressed into the floor', 'Opposite arm and leg reach out', 'Move slowly'], ['Plank']),
  ex('hanging-knee-raise', 'Hanging knee raise', 'Core', 'Bodyweight', 'reps', ['Hang still, no swinging', 'Bring knees to your chest', 'Lower slowly'], ['Lying leg raise']),
  ex('bicycle-crunch', 'Bicycle crunch', 'Core', 'Bodyweight', 'reps', ['Lower back stays on the floor', 'Elbow toward the opposite knee, other leg long', 'Slow and controlled, count each side'], ['Dead bug', 'Russian twist']),
  ex('russian-twist', 'Russian twist', 'Core', 'Bodyweight', 'reps', ['Lean back a little, chest up', 'Turn from your ribs', 'Count each side'], ['Side plank']),
  // Cardio
  ex('brisk-walk', 'Brisk walk', 'Cardio', 'Other', 'time', ['A pace where you can talk but not sing'], ['Bike', 'Jog']),
  ex('jog', 'Jog', 'Cardio', 'Other', 'time', ['Easy pace, relaxed shoulders'], ['Brisk walk', 'Bike']),
  ex('bike', 'Bike', 'Cardio', 'Machine', 'time', ['Steady effort, seat at hip height'], ['Brisk walk']),
  ex('jumping-jacks', 'Jumping jacks', 'Cardio', 'Bodyweight', 'reps', ['Land softly', 'Arms all the way up'], ['Step jacks']),
  ex('mountain-climbers', 'Mountain climbers', 'Cardio', 'Bodyweight', 'reps', ['Hands under shoulders, body in one line', 'Drive one knee to your chest, then switch', 'Hips stay low, count each leg'], ['Plank', 'Jumping jacks']),
  // Mobility
  ex('cat-cow', 'Cat-cow', 'Mobility', 'Bodyweight', 'reps', ['Slow, with your breath', 'Round, then arch your back'], []),
  ex('hip-flexor-stretch', 'Hip flexor stretch', 'Mobility', 'Bodyweight', 'time', ['Half kneel, squeeze the back glute', 'Shift forward gently', 'Each side'], []),
  ex('hamstring-stretch', 'Hamstring stretch', 'Mobility', 'Bodyweight', 'time', ['Long spine, hinge forward', 'Stop at a gentle stretch'], []),
  ex('worlds-greatest-stretch', "World's greatest stretch", 'Mobility', 'Bodyweight', 'reps', ['Lunge, hand down inside the front foot', 'Rotate and reach up', 'Each side'], []),
  ex('thoracic-rotation', 'Open book rotation', 'Mobility', 'Bodyweight', 'reps', ['Lie on your side, knees bent', 'Open your top arm across', 'Follow your hand with your eyes'], []),
  ex('childs-pose', "Child's pose", 'Mobility', 'Bodyweight', 'time', ['Knees wide, sit back on your heels', 'Breathe into your back'], []),
];

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));

export const exerciseKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');

/** A built-in or custom exercise by id. */
export function findExercise(id: string | undefined, custom: ExerciseDef[] = []): ExerciseDef | undefined {
  if (!id) return undefined;
  return BY_ID.get(id) ?? custom.find((c) => c.id === id);
}

/** By name, for logs made before exercises had ids ("Squat" from the old logger). */
export function exerciseByName(name: string, custom: ExerciseDef[] = []): ExerciseDef | undefined {
  const k = exerciseKey(name);
  return [...custom, ...EXERCISES].find((e) => exerciseKey(e.name) === k);
}

/** Search by name, muscle or equipment; every word typed has to match. Best (name starts with it) first. */
export function searchExercises(query: string, opts: { muscle?: Muscle | null; custom?: ExerciseDef[] } = {}): ExerciseDef[] {
  const all = [...(opts.custom ?? []), ...EXERCISES].filter((e) => !opts.muscle || e.muscle === opts.muscle);
  const words = exerciseKey(query).split(' ').filter(Boolean);
  if (!words.length) return all;
  const hay = (e: ExerciseDef) => `${exerciseKey(e.name)} ${e.muscle.toLowerCase()} ${e.equipment.toLowerCase()} ${e.swaps.join(' ').toLowerCase()}`;
  const fuzzy = (w: string) => w.slice(0, Math.max(3, w.length - 2));
  const hits = all.filter((e) => words.every((w) => hay(e).includes(w) || hay(e).includes(fuzzy(w))));
  const name = (e: ExerciseDef) => exerciseKey(e.name);
  return hits.sort((a, b) => Number(name(b).startsWith(words[0]!)) - Number(name(a).startsWith(words[0]!)) || Number(name(b).includes(words[0]!)) - Number(name(a).includes(words[0]!)));
}

/** "bulgarian split squat" -> "Bulgarian split squat", trimmed and capped for a custom exercise name. */
export function cleanExerciseName(s: string): string {
  const t = s.trim().replace(/\s+/g, ' ').slice(0, 40);
  return t ? t[0]!.toUpperCase() + t.slice(1) : '';
}
