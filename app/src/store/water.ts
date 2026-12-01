import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kvStorage } from '@/lib/kv';
import { dayKey } from '@/lib/progress';

/** 8 glasses of 250 ml = the 2 L daily aim on Fuel. */
export const WATER_GLASSES = 8;
export const GLASS_ML = 250;

type WaterState = {
  /** day key -> glasses drunk. Local only, last two weeks kept. */
  days: Record<string, number>;
  add: () => void;
  removeOne: () => void;
  /** Set today's count (Kairo chat and its Undo), kept between 0 and the daily cap. */
  setToday: (glasses: number) => void;
  reset: () => void;
};

const recent = (days: Record<string, number>) => Object.fromEntries(Object.entries(days).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 14));

export const useWater = create<WaterState>()(
  persist(
    (set, get) => ({
      days: {},
      add: () => {
        const today = dayKey();
        const n = get().days[today] ?? 0;
        if (n >= WATER_GLASSES * 2) return;
        set({ days: recent({ ...get().days, [today]: n + 1 }) });
      },
      removeOne: () => {
        const today = dayKey();
        const n = get().days[today] ?? 0;
        if (n > 0) set({ days: { ...get().days, [today]: n - 1 } });
      },
      setToday: (glasses) => {
        const n = Math.max(0, Math.min(WATER_GLASSES * 2, Math.round(glasses)));
        set({ days: recent({ ...get().days, [dayKey()]: n }) });
      },
      reset: () => set({ days: {} }),
    }),
    { name: 'kairo-water', storage: createJSONStorage(() => kvStorage), version: 1 },
  ),
);
