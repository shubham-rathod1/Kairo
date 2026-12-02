import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kvStorage } from '@/lib/kv';
import type { HintTab } from '@/lib/tour';

type GuideState = {
  /** The coach-mark tour on Quests ran (or was skipped). Defaults false, so existing users see it once. */
  tourSeen: boolean;
  hintsSeen: Partial<Record<HintTab, boolean>>;
  /** Trial notices already dismissed, by key ("ending-2", "ended"). */
  noticesSeen: Record<string, boolean>;
  dismissNotice: (key: string) => void;
  finishTour: () => void;
  dismissHint: (tab: HintTab) => void;
  /** "Replay the guide" in Settings: show the tour and every tab hint again. */
  replay: () => void;
};

export const useGuide = create<GuideState>()(
  persist(
    (set, get) => ({
      tourSeen: false,
      hintsSeen: {},
      noticesSeen: {},
      dismissNotice: (key) => set({ noticesSeen: { ...get().noticesSeen, [key]: true } }),
      finishTour: () => set({ tourSeen: true }),
      dismissHint: (tab) => set({ hintsSeen: { ...get().hintsSeen, [tab]: true } }),
      replay: () => set({ tourSeen: false, hintsSeen: {} }),
    }),
    { name: 'kairo-guide', storage: createJSONStorage(() => kvStorage), version: 1 },
  ),
);
