import { useMemo } from 'react';

import { flameOf, gateOf, type Flame, type Gate } from '@/lib/hunt';
import { weekKey } from '@/lib/progress';
import { useDayKey } from '@/lib/use-day';
import { shownQuests, useGame } from '@/store/game';

/** The streak flame as of today. */
export function useFlame(): Flame {
  const activeDays = useGame((s) => s.activeDays);
  const today = useDayKey();
  return useMemo(() => flameOf(activeDays, today), [activeDays, today]);
}

/**
 * This week's gate (offset 0) or last week's (offset -1). HP comes from the quest list as it stands now,
 * so a plan change mid-week moves the target too.
 */
export function useGate(offset: 0 | -1 = 0): Gate {
  const quests = useGame((s) => s.quests);
  const periodEdits = useGame((s) => s.periodEdits);
  const done = useGame((s) => s.done);
  const today = useDayKey();
  return useMemo(() => {
    const list = shownQuests({ quests, periodEdits });
    const ref = new Date(`${today}T12:00:00`);
    ref.setDate(ref.getDate() + offset * 7);
    return gateOf({
      week: weekKey(ref),
      today,
      daily: list.filter((q) => q.cadence === 'daily'),
      weekly: list.filter((q) => q.cadence === 'weekly'),
      done,
    });
  }, [quests, periodEdits, done, today, offset]);
}
