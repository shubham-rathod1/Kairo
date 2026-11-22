import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { ApiError, api } from '@/lib/api';
import { kvStorage } from '@/lib/kv';
import { TemplatePlanEngine } from '@/lib/plan/template-engine';
import { ProfileSchema, type Plan, type Profile, type Quest, type Stat } from '@/lib/plan/types';
import { dayKey, levelFromXp, weekKey } from '@/lib/progress';

export type ActiveQuest = Quest & { id: string };

/** Intake answers collected across onboarding steps before validation. */
export type Draft = Partial<Profile>;

/** The part of game state that syncs to the server as one record (kind "state", id "game"). */
export type Progress = {
  totalXp: number;
  statXp: Record<Stat, number>;
  /** period key (day or week) -> completed quest ids */
  done: Record<string, string[]>;
  /** days on which at least one quest was completed */
  activeDays: string[];
};

type GameState = Progress & {
  draft: Draft;
  profile: Profile | null;
  plan: Plan | null;
  quests: ActiveQuest[];
  pendingLevelUp: number | null;
  /** false between plan generation and the user tapping through the reveal screen */
  introSeen: boolean;
  progressUpdatedAt: number;
  progressDirty: boolean;

  setDraft: (patch: Draft) => void;
  finishOnboarding: () => Promise<{ ok: true } | { ok: false; error: string }>;
  setPlan: (profile: Profile, plan: Plan, introSeen?: boolean) => void;
  finishIntro: () => void;
  /** Go back through onboarding to build a new plan. XP and history are kept. */
  redoPlan: () => void;
  toggleQuest: (id: string) => void;
  /** Complete the first open quest matching `match` (used when a log proves the quest was done). */
  autoComplete: (match: (q: ActiveQuest) => boolean) => void;
  clearLevelUp: () => void;
  applyRemoteProgress: (p: Progress, updatedAt: number) => void;
  markProgressClean: (updatedAt: number) => void;
  reset: () => void;
};

const emptyStats: Record<Stat, number> = { strength: 0, discipline: 0, vitality: 0, wealth: 0, intellect: 0, charisma: 0 };
const emptyProgress: Progress = { totalXp: 0, statXp: emptyStats, done: {}, activeDays: [] };

export const periodKey = (q: Quest) => (q.cadence === 'weekly' ? weekKey() : dayKey());

const toQuests = (plan: Plan): ActiveQuest[] => plan.quests.map((q, i) => ({ ...q, id: `q${i}` }));

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...emptyProgress,
      draft: {},
      profile: null,
      plan: null,
      quests: [],
      pendingLevelUp: null,
      introSeen: false,
      progressUpdatedAt: 0,
      progressDirty: false,

      setDraft: (patch) => set({ draft: { ...get().draft, ...patch } }),

      finishOnboarding: async () => {
        const parsed = ProfileSchema.safeParse(get().draft);
        if (!parsed.success) {
          return { ok: false, error: parsed.error.issues[0]?.message ?? 'Some answers are missing' };
        }
        try {
          const res = await api<{ plan: Plan }>('/v1/plans', { method: 'POST', json: parsed.data });
          get().setPlan(parsed.data, res.plan, false);
        } catch (e) {
          if (!(e instanceof ApiError) || e.code !== 'network') {
            return { ok: false, error: e instanceof Error ? e.message : 'Could not build your plan' };
          }
          // Offline: build the same plan on device so the user can start right away.
          get().setPlan(parsed.data, await new TemplatePlanEngine().generate(parsed.data), false);
        }
        return { ok: true };
      },

      setPlan: (profile, plan, introSeen = true) => set({ profile, plan, quests: toQuests(plan), draft: profile, introSeen }),

      finishIntro: () => set({ introSeen: true }),

      redoPlan: () => set({ profile: null, plan: null, quests: [], introSeen: false }),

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
          progressUpdatedAt: Date.now(),
          progressDirty: true,
        });
      },

      autoComplete: (match) => {
        const s = get();
        const q = s.quests.find((x) => match(x) && !(s.done[periodKey(x)] ?? []).includes(x.id));
        if (q) s.toggleQuest(q.id);
      },

      clearLevelUp: () => set({ pendingLevelUp: null }),

      applyRemoteProgress: (p, updatedAt) => {
        if (get().progressUpdatedAt > updatedAt) return;
        set({ ...emptyProgress, ...p, progressUpdatedAt: updatedAt, progressDirty: false });
      },

      markProgressClean: (updatedAt) => {
        if (get().progressUpdatedAt === updatedAt) set({ progressDirty: false });
      },

      reset: () =>
        set({ ...emptyProgress, draft: {}, profile: null, plan: null, quests: [], pendingLevelUp: null, introSeen: false, progressUpdatedAt: 0, progressDirty: false }),
    }),
    { name: 'kairo-game', storage: createJSONStorage(() => kvStorage), version: 2, migrate: () => ({}) as GameState },
  ),
);

export function progressOf(s: Progress): Progress {
  return { totalXp: s.totalXp, statXp: s.statXp, done: s.done, activeDays: s.activeDays };
}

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
