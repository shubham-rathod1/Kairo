import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { ApiError, api } from '@/lib/api';
import { persistStorage } from '@/lib/persist-storage';
import { legacyBill, type Bill } from '@/lib/bills';
import type { MoneySetup } from '@/lib/ledger';
import { TemplatePlanEngine } from '@/lib/plan/template-engine';
import { ProfileSchema, type Plan, type Profile, type Quest, type Stat } from '@/lib/plan/types';
import { dayKey, levelFromXp, levelUp, weekKey } from '@/lib/progress';
import {
  applyOrder,
  applyPeriodEdits,
  emptyEdits,
  hideIn,
  lookIn,
  mergeOrder,
  norm,
  periodAdds,
  prunePeriods,
  remapEdits,
  renameIn,
  resolveQuests,
  updatePeriod,
  type PeriodEdits,
  type PeriodKeys,
  type QuestEdits,
  type QuestLook,
} from '@/lib/quest-edits';
import { dayActive, mergeProgress, planIdMap, pruneRemoved, pruneTicks, remapById, remapDone, remapTicks, tickKey, type Tick } from '@/lib/progress-merge';
import { useDayKey } from '@/lib/use-day';
import { isTrainingQuest, questsForToday, weekTrainingDay, type TrainingDay } from '@/lib/quests';
import { levelOf } from '@/lib/train/templates';
import { useLogs, visible } from '@/store/logs';
import { useTrain, weekRoutines } from '@/store/train';
import { useQuestAlarms } from '@/store/quest-alarms';

/** `base` is the plan's title when the user renamed the quest; `days` and `image` are the user's repeat days and picture. */
export type ActiveQuest = Quest & { id: string; base?: string } & QuestLook;

/** A fresh id for a new quest: `t…` for just today / this week, `x…` for every day. */
export const newQuestId = (scope: EditScope) => `${scope === 'period' ? 't' : 'x'}${Date.now().toString(36)}`;

/** "period": just today (just this week for a weekly quest). "always": every day from now. */
export type EditScope = 'period' | 'always';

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
  extraQuests: (ActiveQuest & { addedAt?: number })[];
  /** Every tick and untick of the last weeks (see Tick), so two phones merge an untick as an untick. Older records have none. */
  ticks: Record<string, Tick>;
  /** Added quests the user took off: id -> when, so another phone's copy does not bring them back. */
  removed: Record<string, number>;
  /** Highest level whose level-up was shown, so ticking past it again after an untick shows nothing. */
  levelSeen: number;
  /** Renames and removals of plan quests, every day from now. Older records have none. */
  questEdits: QuestEdits;
  /** Renames, removals and adds for one day or week only, keyed by day/week key. Past periods are dropped. */
  periodEdits: PeriodEdits;
  /** How "left to spend" is worked out (Wealth > Budget setup). Null: the plan's defaults. */
  moneySetup?: MoneySetup | null;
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
  /** updatedAt of the progress record the server is known to hold (sent or pulled), so our own echo is not merged. */
  progressSyncedAt: number;
  /** The plan's quests before Redo plan cleared it, so today's ticks can follow them to the new plan. */
  prevPlanQuests: ActiveQuest[] | null;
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
  /** Add a quest on top of the plan (a journal idea, the journal quest). Never pushes another quest out. */
  addQuest: (quest: Quest, id?: string) => 'ok' | 'duplicate' | 'full';
  removeQuest: (id: string) => void;
  /** Rename a quest. The id stays, so its done history, XP and alarm stay with it. */
  renameQuest: (id: string, title: string, scope: EditScope) => void;
  /** Take a quest off the list. XP already earned from it is kept. */
  hideQuest: (id: string, scope: EditScope) => void;
  /** The user's own new quest, from the Quests screen. Pass `id` (from newQuestId) to set an alarm on it after. */
  createQuest: (quest: Quest & QuestLook, scope: EditScope, id?: string) => 'ok' | 'duplicate' | 'full';
  /** Set a quest's picture and repeat days. */
  setQuestLook: (id: string, look: QuestLook) => void;
  /** Save a dragged order for one section (its quest ids, top first). */
  reorderQuests: (ids: string[]) => void;
  /** Save how the monthly budget is worked out; null goes back to the plan's defaults. */
  setMoneySetup: (setup: Omit<MoneySetup, 'at'> | null) => void;
  /** Add a fixed bill, or replace the one with the same id. */
  saveBill: (bill: Bill) => void;
  /** Take a fixed bill off. Payments already logged stay in the history. */
  removeBill: (id: string) => void;
  /** Complete the first open quest matching `match` (used when a log proves the quest was done). Returns it, or null. */
  autoComplete: (match: (q: ActiveQuest) => boolean) => ActiveQuest | null;
  clearLevelUp: () => void;
  applyRemoteProgress: (p: Progress, updatedAt: number) => void;
  /** `updatedAt`: this phone's progress time that was sent; `sentAt`: the record's time on the server. */
  markProgressClean: (updatedAt: number, sentAt?: number) => void;
  reset: () => void;
};

const emptyStats: Record<Stat, number> = { strength: 0, discipline: 0, vitality: 0, wealth: 0, intellect: 0, charisma: 0 };
const emptyProgress: Progress = { totalXp: 0, statXp: emptyStats, done: {}, activeDays: [], extraQuests: [], ticks: {}, removed: {}, levelSeen: 1, questEdits: emptyEdits(), periodEdits: {}, moneySetup: null };

/** Most quests a user can add on top of the plan, so the list stays short. The journal quest does not count. */
export const MAX_EXTRA_QUESTS = 12;

/** Quests the user added that count towards MAX_EXTRA_QUESTS. */
export const addedCount = (extra: { id: string }[] | undefined) => (extra ?? []).filter((q) => q.id !== 'journal').length;

const nowKeys = (): PeriodKeys => ({ day: dayKey(), week: weekKey() });

export const periodKey = (q: Quest) => (q.cadence === 'weekly' ? weekKey() : dayKey());

const planQuests = (plan: Plan | null): ActiveQuest[] => (plan?.quests ?? []).map((q, i) => ({ ...q, id: `q${i}` }));

/** The user's quest list every day: the plan with their permanent edits, then the quests they added. */
const toQuests = (plan: Plan | null, extra: ActiveQuest[] = [], edits?: QuestEdits): ActiveQuest[] => resolveQuests(planQuests(plan), extra, edits);

/** Every quest that can be ticked right now, including today's one-off adds (for XP lookups). */
const tickable = (s: Pick<GameState, 'quests' | 'periodEdits'>): ActiveQuest[] => [...s.quests, ...periodAdds(s.periodEdits, nowKeys())];

/** Plan quest ids are positions (q0, q1...). */
const isPlanId = (id: string) => /^q\d+$/.test(id);

/** Tombstones for added quests that `next` no longer has, so a merge does not bring them back. */
const removedFrom = (s: Pick<Progress, 'extraQuests' | 'removed'>, next: { id: string }[]): Record<string, number> => {
  const kept = new Set(next.map((q) => q.id));
  const gone = (s.extraQuests ?? []).filter((q) => !kept.has(q.id));
  const now = Date.now();
  return { ...pruneRemoved(s.removed, now), ...Object.fromEntries(gone.map((q) => [q.id, now])) };
};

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
      progressSyncedAt: 0,
      prevPlanQuests: null,
      planCreatedAt: null,

      setDraft: (patch) => set({ draft: { ...get().draft, ...patch } }),

      finishOnboarding: () => buildPlan(get, false),

      savePlanEdit: () => buildPlan(get, true),

      setPlan: (profile, plan, introSeen = true) => {
        const s = get();
        // Same plan (sign-in hydrate, offline fallback): edits stay as they are. New plan: carry edits over by title.
        const same = s.plan != null && JSON.stringify(s.plan.quests) === JSON.stringify(plan.quests);
        const questEdits = same ? (s.questEdits ?? emptyEdits()) : remapEdits(s.questEdits, planQuests(plan), (old, q) => isTrainingQuest({ ...q, title: old }) && isTrainingQuest(q));
        const periodEdits = same
          ? prunePeriods(s.periodEdits, nowKeys())
          : Object.fromEntries(Object.entries(prunePeriods(s.periodEdits, nowKeys())).map(([k, e]) => [k, { renamed: {}, hidden: e.hidden.filter((id) => !isPlanId(id)), added: e.added }]));
        // Ticks today and this week follow their quest to its new position, so nothing shows ticked that was not.
        const keys = nowKeys();
        const before = s.plan ? planQuests(s.plan) : (s.prevPlanQuests ?? []);
        const bothTraining = (a: ActiveQuest, b: ActiveQuest) => isTrainingQuest(a) && isTrainingQuest(b);
        const done = same || !before.length ? s.done : remapDone(s.done, [keys.day, keys.week], before, planQuests(plan), bothTraining);
        const ticks = same || !before.length ? s.ticks : remapTicks(s.ticks, [keys.day, keys.week], planIdMap(before, planQuests(plan), bothTraining));
        // Alarms are keyed by quest id too: they follow their quest, and one whose quest left the plan goes.
        if (!same && before.length) {
          const alarms = useQuestAlarms.getState();
          alarms.replace(remapById(alarms.alarms, planIdMap(before, planQuests(plan), bothTraining)));
        }
        const changed = JSON.stringify(questEdits) !== JSON.stringify(s.questEdits ?? emptyEdits()) || done !== s.done;
        set({
          profile,
          plan,
          questEdits,
          periodEdits,
          done,
          ticks,
          prevPlanQuests: null,
          quests: toQuests(plan, s.extraQuests, questEdits),
          draft: profile,
          introSeen,
          planCreatedAt: s.planCreatedAt ?? Date.now(),
          ...(changed ? { progressUpdatedAt: Date.now(), progressDirty: true } : null),
        });
      },

      finishIntro: () => set({ introSeen: true }),

      redoPlan: () => set({ profile: null, plan: null, quests: [], introSeen: false, prevPlanQuests: planQuests(get().plan) }),

      toggleQuest: (id) => {
        const s = get();
        const quest = tickable(s).find((q) => q.id === id);
        if (!quest) return;
        const key = periodKey(quest);
        const list = s.done[key] ?? [];
        const completing = !list.includes(id);
        const delta = completing ? quest.xp : -quest.xp;
        const totalXp = Math.max(0, s.totalXp + delta);
        const up = levelUp(s.levelSeen ?? 1, s.totalXp, totalXp);
        const today = dayKey();
        const now = Date.now();
        const done = { ...s.done, [key]: completing ? [...list, id] : list.filter((x) => x !== id) };
        const ticks = { ...pruneTicks(s.ticks, now), [tickKey(key, id)]: { on: completing, at: now, xp: quest.xp, stat: quest.stat, day: today } };
        // Unticking the last quest ticked today takes the day back off the streak (tick, untick no longer counts).
        const active = dayActive(done, ticks, today);
        const activeDays = active ? (s.activeDays.includes(today) ? s.activeDays : [...s.activeDays, today]) : s.activeDays.filter((d) => d !== today);

        set({
          totalXp,
          statXp: { ...s.statXp, [quest.stat]: Math.max(0, (s.statXp[quest.stat] ?? 0) + delta) },
          done,
          ticks,
          activeDays,
          levelSeen: up.seen,
          pendingLevelUp: up.show ?? s.pendingLevelUp,
          progressUpdatedAt: now,
          progressDirty: true,
        });
      },

      addQuest: (quest, id) => {
        const s = get();
        const extra = s.extraQuests ?? [];
        const title = norm(quest.title);
        if (!title || s.quests.some((q) => q.id === id || norm(q.title) === title)) return 'duplicate';
        // A full list says so; it never silently drops a quest the user added earlier.
        if (id !== 'journal' && addedCount(extra) >= MAX_EXTRA_QUESTS) return 'full';
        const kept = [...extra, { ...quest, title: quest.title.trim(), id: id ?? `x${Date.now().toString(36)}`, addedAt: Date.now() }];
        set({ extraQuests: kept, quests: toQuests(s.plan, kept, s.questEdits), progressUpdatedAt: Date.now(), progressDirty: true });
        return 'ok';
      },

      removeQuest: (id) => {
        const s = get();
        const kept = (s.extraQuests ?? []).filter((q) => q.id !== id);
        set({ extraQuests: kept, removed: removedFrom(s, kept), quests: toQuests(s.plan, kept, s.questEdits), progressUpdatedAt: Date.now(), progressDirty: true });
      },

      renameQuest: (id, title, scope) => {
        const s = get();
        const next = renameIn(s, id, title, scope, nowKeys());
        if (next) set({ ...next, quests: toQuests(s.plan, next.extraQuests, next.questEdits), progressUpdatedAt: Date.now(), progressDirty: true });
      },

      hideQuest: (id, scope) => {
        const s = get();
        const next = hideIn(s, id, scope, nowKeys());
        if (next) set({ ...next, removed: removedFrom(s, next.extraQuests), quests: toQuests(s.plan, next.extraQuests, next.questEdits), progressUpdatedAt: Date.now(), progressDirty: true });
      },

      setQuestLook: (id, look) => {
        const s = get();
        const next = lookIn(s, id, look, nowKeys());
        if (next) set({ ...next, quests: toQuests(s.plan, next.extraQuests, next.questEdits), progressUpdatedAt: Date.now(), progressDirty: true });
      },

      reorderQuests: (ids) => {
        const s = get();
        const questEdits = { ...(s.questEdits ?? emptyEdits()), order: mergeOrder(s.questEdits?.order, ids) };
        set({ questEdits, progressUpdatedAt: Date.now(), progressDirty: true });
      },

      setMoneySetup: (setup) => set({ moneySetup: setup ? { ...setup, at: Date.now() } : null, progressUpdatedAt: Date.now(), progressDirty: true }),
      saveBill: (bill) => {
        const s = get();
        const base = setupOrDefault(s.moneySetup, s.plan);
        const list = billsOf(base, dayKey().slice(0, 7));
        const billList = list.some((b) => b.id === bill.id) ? list.map((b) => (b.id === bill.id ? bill : b)) : [...list, bill];
        set({ moneySetup: { ...base, bills: 0, billList, at: Date.now() }, progressUpdatedAt: Date.now(), progressDirty: true });
      },
      removeBill: (id) => {
        const s = get();
        const base = setupOrDefault(s.moneySetup, s.plan);
        const billList = billsOf(base, dayKey().slice(0, 7)).filter((b) => b.id !== id);
        set({ moneySetup: { ...base, bills: 0, billList, at: Date.now() }, progressUpdatedAt: Date.now(), progressDirty: true });
      },

      createQuest: (quest, scope, newId) => {
        const s = get();
        const keys = nowKeys();
        const title = norm(quest.title);
        if (!title) return 'duplicate';
        const shown = applyPeriodEdits(s.quests, s.periodEdits, keys);
        if (shown.some((q) => norm(q.title) === title)) return 'duplicate';
        const id = newId ?? newQuestId(scope);
        const { days, image, ...base } = quest;
        const added: ActiveQuest = { ...base, title: quest.title.trim(), id, ...(days != null && scope === 'always' && quest.cadence === 'daily' ? { days } : {}), ...(image ? { image } : {}) };
        if (scope === 'period') {
          const key = quest.cadence === 'weekly' ? keys.week : keys.day;
          const periodEdits = updatePeriod(s.periodEdits, keys, key, (e) => ({ ...e, added: [...e.added, added] }));
          set({ periodEdits, progressUpdatedAt: Date.now(), progressDirty: true });
          return 'ok';
        }
        if (addedCount(s.extraQuests) >= MAX_EXTRA_QUESTS) return 'full';
        const extraQuests = [...(s.extraQuests ?? []), { ...added, addedAt: Date.now() }];
        set({ extraQuests, quests: toQuests(s.plan, extraQuests, s.questEdits), progressUpdatedAt: Date.now(), progressDirty: true });
        return 'ok';
      },

      autoComplete: (match) => {
        const s = get();
        // Only quests on today's list: one the user took off for today is not ticked by a log.
        const q = applyPeriodEdits(s.quests, s.periodEdits, nowKeys()).find((x) => match(x) && !(s.done[periodKey(x)] ?? []).includes(x.id));
        if (!q) return null;
        s.toggleQuest(q.id);
        return q;
      },

      clearLevelUp: () => set({ pendingLevelUp: null }),

      applyRemoteProgress: (p, updatedAt) => {
        const s = get();
        // Our own record coming back, or one we already have: nothing new.
        if (updatedAt <= (s.progressSyncedAt ?? 0)) return;
        const remote: Progress = {
          ...emptyProgress,
          ...p,
          extraQuests: p.extraQuests ?? [],
          ticks: p.ticks ?? {},
          removed: p.removed ?? {},
          // Levels only go up: an older record without one, or a lower one, keeps this phone's.
          levelSeen: Math.max(p.levelSeen ?? 1, s.levelSeen ?? 1, levelFromXp(p.totalXp ?? 0).level),
          // A record from an older app has no edits: keep this device's rather than wiping them.
          questEdits: p.questEdits ?? s.questEdits ?? emptyEdits(),
          periodEdits: prunePeriods(p.periodEdits ?? s.periodEdits, nowKeys()),
          // The newer budget setup wins; a record from an older app has none and keeps this phone's.
          moneySetup: newerSetup(s.moneySetup, p.moneySetup),
        };
        if (s.progressDirty) {
          // Both phones changed progress since they last agreed: per quest the later tick or untick wins, XP
          // follows, the newer side's quest edits stay, and the result is pushed.
          const mine = s.progressUpdatedAt > updatedAt;
          const lookup = new Map([...tickable(s), ...remote.extraQuests, ...periodAdds(remote.periodEdits, nowKeys())].map((q) => [q.id, q]));
          const merged = mergeProgress(progressOf(s), remote, (id) => lookup.get(id) ?? null);
          merged.levelSeen = Math.max(merged.levelSeen ?? 1, s.levelSeen ?? 1, levelFromXp(merged.totalXp).level);
          const questEdits = mine ? (s.questEdits ?? emptyEdits()) : remote.questEdits;
          const periodEdits = mine ? prunePeriods(s.periodEdits, nowKeys()) : remote.periodEdits;
          set({ ...merged, questEdits, periodEdits, quests: toQuests(s.plan, merged.extraQuests, questEdits), progressUpdatedAt: Math.max(Date.now(), updatedAt + 1), progressDirty: true, progressSyncedAt: updatedAt });
          return;
        }
        if (s.progressUpdatedAt > updatedAt) return;
        set({ ...remote, quests: toQuests(s.plan, remote.extraQuests, remote.questEdits), progressUpdatedAt: updatedAt, progressDirty: false, progressSyncedAt: updatedAt });
      },

      markProgressClean: (updatedAt, sentAt = updatedAt) => {
        if (get().progressUpdatedAt === updatedAt) set({ progressDirty: false });
        if (sentAt > (get().progressSyncedAt ?? 0)) set({ progressSyncedAt: sentAt });
      },

      reset: () =>
        set({ ...emptyProgress, draft: {}, profile: null, plan: null, quests: [], pendingLevelUp: null, introSeen: false, progressUpdatedAt: 0, progressDirty: false, progressSyncedAt: 0, prevPlanQuests: null, planCreatedAt: null }),
    }),
    {
      name: 'kairo-game',
      storage: persistStorage(),
      version: 3,
      // Only saves from before version 2 are dropped. A later bump must keep the data: new fields fill in
      // from the defaults above (zustand merges the saved state over them), so a migration only renames.
      // 3: levelSeen starts at the level already reached, so no old level-up shows again.
      migrate: (saved, version) => {
        if (version < 2) return {} as GameState;
        const s = saved as Partial<GameState>;
        return (version < 3 ? { ...s, levelSeen: levelFromXp(s.totalXp ?? 0).level } : s) as GameState;
      },
    },
  ),
);

export function progressOf(s: Progress): Progress {
  return {
    totalXp: s.totalXp,
    statXp: s.statXp,
    done: s.done,
    activeDays: s.activeDays,
    extraQuests: s.extraQuests ?? [],
    ticks: pruneTicks(s.ticks),
    removed: pruneRemoved(s.removed),
    levelSeen: s.levelSeen ?? 1,
    questEdits: s.questEdits ?? emptyEdits(),
    periodEdits: prunePeriods(s.periodEdits, nowKeys()),
    moneySetup: s.moneySetup ?? null,
  };
}

/** Of two budget setups, the one changed last. A record from an older app (no field) keeps this phone's. */
/**
 * The user's fixed bills. An older Budget setup's one "fixed bills" total shows as a single bill due
 * on the 1st until the user edits the list.
 */
export function billsOf(setup: Pick<MoneySetup, 'bills' | 'billList'> | null | undefined, month: string): Bill[] {
  if (!setup) return [];
  if (setup.billList) return setup.billList;
  const legacy = legacyBill(setup.bills, month);
  return legacy ? [legacy] : [];
}

function setupOrDefault(setup: MoneySetup | null | undefined, plan: Plan | null): Omit<MoneySetup, 'at'> {
  return setup ?? { saveMode: 'pct', save: plan?.money.saveTargetPct ?? 0, bills: 0, addIncome: true };
}

function newerSetup(mine: MoneySetup | null | undefined, theirs: MoneySetup | null | undefined): MoneySetup | null {
  if (theirs === undefined) return mine ?? null;
  if (!mine) return theirs;
  if (!theirs) return mine;
  return theirs.at > mine.at ? theirs : mine;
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
  const periodEdits = useGame((s) => s.periodEdits);
  const order = useGame((s) => s.questEdits?.order);
  const basePlan = useGame((s) => s.plan);
  const done = useGame((s) => s.done);
  const workouts = useLogs((s) => s.workouts);
  const today = useDayKey();
  // The user's week (Train: each workout has its weekdays) names today's training quest.
  const routines = useTrain((s) => s.routines);
  const userSplit = useTrain((s) => s.split);
  const userDays = useTrain((s) => s.daysPerWeek);
  const seeded = useTrain((s) => s.seeded);
  const userLevel = useTrain((s) => s.level);
  const trainingLevel = useGame((s) => s.profile?.trainingLevel);
  const plan = basePlan;
  const week = useMemo(() => weekRoutines({ routines, split: userSplit, daysPerWeek: userDays, seeded }, basePlan, userLevel ?? levelOf(trainingLevel)), [routines, userSplit, userDays, seeded, basePlan, userLevel, trainingLevel]);
  return useMemo(() => {
    const all = visible(workouts);
    const workedOutToday = all.some((w) => w.day === today);
    // Days trained this week before today (two logs on one day count once).
    const workoutsBeforeToday = new Set(all.filter((w) => w.day !== today && weekKey(new Date(`${w.day}T12:00:00`)) === weekKey()).map((w) => w.day)).size;
    const isDone = (q: ActiveQuest) => (done[periodKey(q)] ?? []).includes(q.id);
    const training = weekTrainingDay(week, new Date());
    return {
      quests: applyOrder(questsForToday(applyPeriodEdits(quests, periodEdits, nowKeys()), plan, { workoutsBeforeToday, workedOutToday, isDone, day: training }), order),
      training,
      workedOutToday,
    };
  }, [quests, periodEdits, order, plan, done, workouts, today, week]);
}

/** The quest list with today's and this week's one-off edits applied (before the split-day rules). */
export function shownQuests(s: Pick<Progress, 'periodEdits'> & { quests: ActiveQuest[] }): ActiveQuest[] {
  return applyPeriodEdits(s.quests, s.periodEdits, nowKeys());
}

/** True for a quest added for just today or this week (it has no "every day" version). */
export const isOneOffQuest = (id: string) => id.startsWith('t');
