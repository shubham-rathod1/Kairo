import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { ApiError, api } from '@/lib/api';
import { kvStorage } from '@/lib/kv';
import { TemplatePlanEngine } from '@/lib/plan/template-engine';
import { ProfileSchema, type Plan, type Profile, type Quest, type Stat } from '@/lib/plan/types';
import { dayKey, levelFromXp, weekKey } from '@/lib/progress';
import { questsForToday, trainingDay, type TrainingDay } from '@/lib/quests';
import { useLogs, visible } from '@/store/logs';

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
  /** Quests the user added on top of the plan (journal ideas, the journal quest itself). Kept across plan redos. */
  extraQuests: ActiveQuest[];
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
  /** When this device first got a plan (ms). Kept across plan redos; the first month's budget is pro-rated from it. */
  planCreatedAt: number | null;

  setDraft: (patch: Draft) => void;
  finishOnboarding: () => Promise<{ ok: true } | { ok: false; error: string }>;
  /** Edit my plan: rebuild the plan from the edited answers. XP, history, added quests and planCreatedAt stay. */
  savePlanEdit: () => Promise<{ ok: true } | { ok: false; error: string }>;
  setPlan: (profile: Profile, plan: Plan, introSeen?: boolean) => void;
  finishIntro: () => void;
  /** Go back through onboarding to build a new plan. XP and history are kept. */
  redoPlan: () => void;
  toggleQuest: (id: string) => void;
  /** Add a quest on top of the plan. Returns false when it is already there. */
  addQuest: (quest: Quest, id?: string) => boolean;
  removeQuest: (id: string) => void;
  /** Complete the first open quest matching `match` (used when a log proves the quest was done). Returns it, or null. */
  autoComplete: (match: (q: ActiveQuest) => boolean) => ActiveQuest | null;
  clearLevelUp: () => void;
  applyRemoteProgress: (p: Progress, updatedAt: number) => void;
  markProgressClean: (updatedAt: number) => void;
  reset: () => void;
};

const emptyStats: Record<Stat, number> = { strength: 0, discipline: 0, vitality: 0, wealth: 0, intellect: 0, charisma: 0 };
const emptyProgress: Progress = { totalXp: 0, statXp: emptyStats, done: {}, activeDays: [], extraQuests: [] };

/** Most quests a user can add on top of the plan, so the list stays short. */
export const MAX_EXTRA_QUESTS = 6;

export const periodKey = (q: Quest) => (q.cadence === 'weekly' ? weekKey() : dayKey());

const toQuests = (plan: Plan | null, extra: ActiveQuest[] = []): ActiveQuest[] => [
  ...(plan?.quests ?? []).map((q, i) => ({ ...q, id: `q${i}` })),
  ...extra,
];

/** Validate the draft and build a plan (server first, the same plan on device when offline). */
async function buildPlan(get: () => GameState, introSeen: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = ProfileSchema.safeParse(get().draft);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Some answers are missing' };
  }
  try {
    const res = await api<{ plan: Plan }>('/v1/plans', { method: 'POST', json: parsed.data });
    get().setPlan(parsed.data, res.plan, introSeen);
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== 'network') {
      return { ok: false, error: e instanceof Error ? e.message : 'Could not build your plan' };
    }
    // Offline: build the same plan on device so the user can carry on right away.
    get().setPlan(parsed.data, await new TemplatePlanEngine().generate(parsed.data), introSeen);
  }
  return { ok: true };
}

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
      planCreatedAt: null,

      setDraft: (patch) => set({ draft: { ...get().draft, ...patch } }),

      finishOnboarding: () => buildPlan(get, false),

      savePlanEdit: () => buildPlan(get, true),

      setPlan: (profile, plan, introSeen = true) =>
        set({ profile, plan, quests: toQuests(plan, get().extraQuests), draft: profile, introSeen, planCreatedAt: get().planCreatedAt ?? Date.now() }),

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

      addQuest: (quest, id) => {
        const s = get();
        const extra = s.extraQuests ?? [];
        const title = quest.title.trim().toLowerCase();
        if (s.quests.some((q) => q.id === id || q.title.trim().toLowerCase() === title)) return false;
        // Keep the list short: the journal quest stays, the oldest added idea makes room.
        let kept = [...extra, { ...quest, id: id ?? `x${Date.now().toString(36)}` }];
        while (kept.length > MAX_EXTRA_QUESTS) {
          const drop = kept.findIndex((q) => q.id !== 'journal');
          kept = kept.filter((_, i) => i !== drop);
        }
        set({ extraQuests: kept, quests: toQuests(s.plan, kept), progressUpdatedAt: Date.now(), progressDirty: true });
        return true;
      },

      removeQuest: (id) => {
        const s = get();
        const kept = (s.extraQuests ?? []).filter((q) => q.id !== id);
        set({ extraQuests: kept, quests: toQuests(s.plan, kept), progressUpdatedAt: Date.now(), progressDirty: true });
      },

      autoComplete: (match) => {
        const s = get();
        const q = s.quests.find((x) => match(x) && !(s.done[periodKey(x)] ?? []).includes(x.id));
        if (!q) return null;
        s.toggleQuest(q.id);
        return q;
      },

      clearLevelUp: () => set({ pendingLevelUp: null }),

      applyRemoteProgress: (p, updatedAt) => {
        if (get().progressUpdatedAt > updatedAt) return;
        const extraQuests = p.extraQuests ?? [];
        set({ ...emptyProgress, ...p, extraQuests, quests: toQuests(get().plan, extraQuests), progressUpdatedAt: updatedAt, progressDirty: false });
      },

      markProgressClean: (updatedAt) => {
        if (get().progressUpdatedAt === updatedAt) set({ progressDirty: false });
      },

      reset: () =>
        set({ ...emptyProgress, draft: {}, profile: null, plan: null, quests: [], pendingLevelUp: null, introSeen: false, progressUpdatedAt: 0, progressDirty: false, planCreatedAt: null }),
    }),
    { name: 'kairo-game', storage: createJSONStorage(() => kvStorage), version: 2, migrate: () => ({}) as GameState },
  ),
);

export function progressOf(s: Progress): Progress {
  return { totalXp: s.totalXp, statXp: s.statXp, done: s.done, activeDays: s.activeDays, extraQuests: s.extraQuests ?? [] };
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

/**
 * Today's quests as the Quests screen shows them: the training quest follows today's split day and
 * hides on rest days (see questsForToday). Display only; saved plans and progress are untouched.
 */
export function useToday(): { quests: ActiveQuest[]; training: TrainingDay | null; workedOutToday: boolean } {
  const quests = useGame((s) => s.quests);
  const plan = useGame((s) => s.plan);
  const done = useGame((s) => s.done);
  const workouts = useLogs((s) => s.workouts);
  const today = dayKey();
  return useMemo(() => {
    const week = visible(workouts).filter((w) => weekKey(new Date(w.at)) === weekKey());
    const workedOutToday = week.some((w) => w.day === today);
    const workoutsBeforeToday = week.filter((w) => w.day !== today).length;
    const isDone = (q: ActiveQuest) => (done[periodKey(q)] ?? []).includes(q.id);
    return {
      quests: questsForToday(quests, plan, { workoutsBeforeToday, workedOutToday, isDone }),
      training: plan ? trainingDay(plan, workoutsBeforeToday, workedOutToday) : null,
      workedOutToday,
    };
  }, [quests, plan, done, workouts, today]);
}
