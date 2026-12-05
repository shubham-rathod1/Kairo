import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/persist-storage';
import type { QuestAlarm } from '@/lib/quest-alarms';

/** Per-quest alarm times. Per device and not synced, like the other reminder settings. */
type QuestAlarmsState = {
  alarms: Record<string, QuestAlarm>;
  set: (questId: string, alarm: QuestAlarm) => void;
  remove: (questId: string) => void;
  /** Every alarm at once (after a new plan renumbers quests). */
  replace: (alarms: Record<string, QuestAlarm>) => void;
  reset: () => void;
};

export const useQuestAlarms = create<QuestAlarmsState>()(
  persist(
    (set, get) => ({
      alarms: {},
      set: (questId, alarm) => set({ alarms: { ...get().alarms, [questId]: alarm } }),
      remove: (questId) => {
        const { [questId]: _gone, ...rest } = get().alarms;
        set({ alarms: rest });
      },
      replace: (alarms) => set({ alarms }),
      reset: () => set({ alarms: {} }),
    }),
    { name: 'kairo-quest-alarms', storage: persistStorage(), version: 1 },
  ),
);
