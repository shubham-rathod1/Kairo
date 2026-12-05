import type { ImageSource } from 'expo-image';

/**
 * Exercise demos, by exercise id: a looping animated GIF or WebP, bundled (`require('…/back-squat.gif')`)
 * or an https URL. When an exercise has one, Train shows the demo and no text tips; without one it shows
 * a placeholder card and the short tips.
 *
 * Empty for now: no open-licensed set of exercise animations was found that Kairo may ship (see
 * assets/exercises/README.md). Add one line per exercise when demos are licensed or made.
 */
export const EXERCISE_MEDIA: Record<string, { source: ImageSource; credit?: string }> = {};

export const demoFor = (exerciseId: string | undefined) => (exerciseId ? EXERCISE_MEDIA[exerciseId] : undefined);
