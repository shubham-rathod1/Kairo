import { router } from 'expo-router';

/**
 * Log screens live in their tab's stack. When a quest row on the Quests screen opened one, it passes
 * `from: 'quests'`, and saving goes back to Quests instead of leaving the user on that tab.
 */
export function leaveLogger(from?: string) {
  router.back();
  if (from === 'quests') router.navigate('/');
}
