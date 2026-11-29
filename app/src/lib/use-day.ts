import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { dayKey } from '@/lib/progress';

/**
 * Today's day key that changes at local midnight and when the app comes back to the front, so a
 * screen left open overnight shows the new day's quests instead of yesterday's ticks.
 */
export function useDayKey(): string {
  const [day, setDay] = useState(dayKey);
  useEffect(() => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1).getTime() - now.getTime();
    const timer = setTimeout(() => setDay(dayKey()), midnight);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setDay(dayKey());
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [day]);
  return day;
}
