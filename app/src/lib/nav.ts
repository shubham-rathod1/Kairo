import { router } from 'expo-router';

/**
 * The Quests tab. Its URL is `/`, but `/` is also the signed-out Welcome screen, so navigate with the
 * group path: plain `/` can resolve to Welcome and leave the tabs on the wrong tab.
 */
export const QUESTS_HREF = '/(tabs)/(quests)' as const;

/**
 * Log screens live in their tab's stack. When a quest row on the Quests screen opened one, it passes
 * `from: 'quests'`, and saving goes back to Quests instead of leaving the user on that tab.
 */
export function leaveLogger(from?: string) {
  router.back();
  if (from === 'quests') router.navigate(QUESTS_HREF);
}
