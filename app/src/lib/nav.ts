import { router, useNavigation } from 'expo-router';
import { useEffect } from 'react';

/**
 * The Quests tab. Its URL is `/`, but `/` is also the signed-out Welcome screen, so navigate with the
 * group path: plain `/` can resolve to Welcome and leave the tabs on the wrong tab.
 */
export const QUESTS_HREF = '/(tabs)/(quests)' as const;

/** Set by swapLogger: the next close of a logger opens another screen, so it must not jump to Quests. */
let swapping = false;

/**
 * Log screens live in their tab's stack. When a quest row on the Quests screen opened one, it passes
 * `from: 'quests'`, and saving goes back to Quests instead of leaving the user on that tab.
 */
export function leaveLogger(from?: string) {
  router.back();
  if (from === 'quests') router.navigate(QUESTS_HREF);
}

/** Close this logger and open another screen in its place, so Back from that screen skips the logger. */
export function swapLogger(open: () => void) {
  // beforeRemove runs inside the back dispatch, so the flag only covers this one close.
  swapping = true;
  try {
    router.back();
  } finally {
    swapping = false;
  }
  open();
}

/**
 * A logger opened from a quest row on Quests: Android Back, the header arrow and the swipe all return to
 * Quests, the same as saving does, instead of landing on the logger's own tab.
 */
export function useBackToQuests(from?: string) {
  const navigation = useNavigation();
  useEffect(() => {
    if (from !== 'quests') return;
    return navigation.addListener('beforeRemove', (e) => {
      if (swapping) return;
      const type = e.data.action.type;
      if (type === 'GO_BACK' || type === 'POP') setTimeout(() => router.navigate(QUESTS_HREF), 0);
    });
  }, [from, navigation]);
}
