import { create } from 'zustand';

import type { PlanItem } from '@/lib/train/templates';

/** The workout being built on Build a workout; Add exercise adds to it. Not saved until the user saves. */
type DraftState = {
  items: PlanItem[];
  set: (items: PlanItem[]) => void;
  add: (exerciseId: string, timed: boolean) => void;
};

export const useRoutineDraft = create<DraftState>()((set, get) => ({
  items: [],
  set: (items) => set({ items }),
  add: (exerciseId, timed) => set({ items: [...get().items, { exerciseId, sets: 3, reps: timed ? '45' : '10', rest: timed ? 30 : 90 }].slice(0, 20) }),
}));
