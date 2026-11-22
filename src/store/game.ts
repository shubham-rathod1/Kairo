import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kvStorage } from '@/lib/kv';
import { TemplatePlanEngine } from '@/lib/plan/template-engine';
import { ProfileSchema, type Plan, type Profile, type Quest, type Stat } from '@/lib/plan/types';
import { dayKey, levelFromXp, weekKey } from '@/lib/progress';

export type ActiveQuest = Quest & { id: string };

/** Intake answers collected across onboarding steps before validation. */
export type Draft = Partial<Profile>;

type GameState = {
  draft: Draft;
  profile: Profile | null;
  plan: Plan | null;
  quests: ActiveQuest[];
  totalXp: number;
  statXp: Record<Stat, number>;
  /** period key (day or week) -> completed quest ids */
  done: Record<string, string[]>;
  /** days on which at least one quest was completed */
  activeDays: string[];
  pendingLevelUp: number | null;

  setDraft: (patch: Draft) => void;
  finishOnboarding: () => Promise<{ ok: true } | { ok: false; error: string }>;
  toggleQuest: (id: string) => void;
  clearLevelUp: () => void;
  reset: () => void;
};

const emptyStats: Record<Stat, number> = { strength: 0, discipline: 0, vitality: 0, wealth: 0, intellect: 0, charisma: 0 };

export const periodKey = (q: Quest) => (q.cadence === 'weekly' ? weekKey() : dayKey());

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      draft: {},
      profile: null,
      plan: null,
      quests: [],
      totalXp: 0,
      statXp: emptyStats,
      done: {},
      activeDays: [],
      pendingLevelUp: null,

      setDraft: (patch) => set({ draft: { ...get().draft, ...patch } }),

      finishOnboarding: async () => {
        const parsed = ProfileSchema.safeParse(get().draft);
        if (!parsed.success) {
          return { ok: false, error: parsed.error.issues[0]?.message ?? 'Some answers are missing' };
        }
        // Offline-first: plan is built on device; the API version replaces it after sync.
        const plan = await new TemplatePlanEngine().generate(parsed.data);
        set({
          profile: parsed.data,
          plan,
          quests: plan.quests.map((q, i) => ({ ...q, id: `q${i}` })),
        });
        return { ok: true };
      },

      toggleQuest: (id) => {
        const s = get();
        const quest = s.quests.find((q) => q.id === id);
        if (!quest) return;
        const key = periodKey(quest);
        const list = s.done[key] ?? [];
        const completing = !list.includes(id);
        const delta = completing ? quest.xp : -quest.xp;
        const before = levelFromXp(s.totalXp).level;
        const totalXp = Math.max(0, s.totalXp + delta);
        const after = levelFromXp(totalXp).level;
        const today = dayKey();

        set({
          totalXp,
          statXp: { ...s.statXp, [quest.stat]: Math.max(0, s.statXp[quest.stat] + delta) },
          done: { ...s.done, [key]: completing ? [...list, id] : list.filter((x) => x !== id) },
          activeDays: completing && !s.activeDays.includes(today) ? [...s.activeDays, today] : s.activeDays,
          pendingLevelUp: after > before ? after : s.pendingLevelUp,
        });
      },

      clearLevelUp: () => set({ pendingLevelUp: null }),

      reset: () =>
        set({ draft: {}, profile: null, plan: null, quests: [], totalXp: 0, statXp: emptyStats, done: {}, activeDays: [], pendingLevelUp: null }),
    }),
    { name: 'kairo-game', storage: createJSONStorage(() => kvStorage), version: 1 },
  ),
);

/** Consecutive days (ending today or yesterday) with at least one completed quest. */
export function streak(activeDays: string[]): number {
  const set = new Set(activeDays);
  const d = new Date();
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(d))) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
