import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { dayKey } from '@/lib/progress';

/**
 * One clock for the whole app: today's day key (phone's local date). It moves at local midnight, when the
 * app comes back to the front, and on a once-a-minute check, so every screen that reads it (quests, meals,
 * water, journal) starts the new day together, even if the app was left open overnight.
 */
const useClock = create<{ day: string }>()(() => ({ day: dayKey() }));

const check = () => {
  const day = dayKey();
  if (useClock.getState().day !== day) useClock.setState({ day });
};

/** Today's day key; screens that read it redraw when the day changes. */
export function useDayKey(): string {
  return useClock((s) => s.day);
}

/** Mount once at the root: keeps the clock in step with the phone's date. */
export function useDayClock() {
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    const timer = setInterval(check, 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);
}
