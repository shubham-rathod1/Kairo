import type { ImageSource } from 'expo-image';

/**
 * Exercise demos, by exercise id (ids are in ./catalog). Each is a looping animated WebP bundled with the
 * app from assets/exercises/<id>.webp, so it works offline and only decodes when a demo is opened.
 * When an exercise has one, Train shows the loop and no text tips; without one it shows "Demo coming soon"
 * and the short tips.
 *
 * Adding a clip is one line: drop <id>.webp in assets/exercises (recipe: docs/exercise-demos.md) and add
 *   'exercise-id': require('../../../assets/exercises/exercise-id.webp'),
 * Several ids may share one clip when the move looks the same.
 */
const CLIPS: Record<string, ImageSource> = {
  'back-squat': require('../../../assets/exercises/back-squat.webp'),
  'push-up': require('../../../assets/exercises/push-up.webp'),
  'db-bench-press': require('../../../assets/exercises/db-bench-press.webp'),
  'barbell-row': require('../../../assets/exercises/barbell-row.webp'),
  'db-shoulder-press': require('../../../assets/exercises/db-shoulder-press.webp'),
  'romanian-deadlift': require('../../../assets/exercises/romanian-deadlift.webp'),
  'db-rdl': require('../../../assets/exercises/romanian-deadlift.webp'),
  'db-curl': require('../../../assets/exercises/db-curl.webp'),
  'bicycle-crunch': require('../../../assets/exercises/bicycle-crunch.webp'),
  deadlift: require('../../../assets/exercises/deadlift.webp'),
  'lat-pulldown': require('../../../assets/exercises/lat-pulldown.webp'),
  'leg-press': require('../../../assets/exercises/leg-press.webp'),
  'walking-lunge': require('../../../assets/exercises/walking-lunge.webp'),
  plank: require('../../../assets/exercises/plank.webp'),
  'pull-up': require('../../../assets/exercises/pull-up.webp'),
  'triceps-pushdown': require('../../../assets/exercises/triceps-pushdown.webp'),
  'chest-fly': require('../../../assets/exercises/chest-fly.webp'),
  'lateral-raise': require('../../../assets/exercises/lateral-raise.webp'),
  'hammer-curl': require('../../../assets/exercises/hammer-curl.webp'),
  'mountain-climbers': require('../../../assets/exercises/mountain-climbers.webp'),
  'calf-raise': require('../../../assets/exercises/calf-raise.webp'),
  'hip-thrust': require('../../../assets/exercises/hip-thrust.webp'),
};

/** Clips are 640×360 (16:9). */
export const DEMO_ASPECT = 16 / 9;

export const demoFor = (exerciseId: string | undefined): { source: ImageSource } | undefined => {
  const source = exerciseId ? CLIPS[exerciseId] : undefined;
  return source ? { source } : undefined;
};
