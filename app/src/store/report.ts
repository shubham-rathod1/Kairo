import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { api } from '@/lib/api';
import { kvStorage } from '@/lib/kv';
import { dayKey } from '@/lib/progress';
import { periodKey, streak, useGame, useToday } from '@/store/game';
import { useJournal } from '@/store/journal';
import { useLogs, visible } from '@/store/logs';
import { useMonthMoney } from '@/store/month-money';
import { WATER_GLASSES, useWater } from '@/store/water';

/** Mirror of kairo-api/src/report/daily.ts `Day` (what the phone sends: totals only, no notes or entry text). */
export type DayInput = {
  day: string;
  currency: string;
  quests: { done: number; total: number; xp: number };
  streak: number;
  training: { planned: boolean; done: boolean; day?: string };
  protein: { grams: number; target: number | null };
  calories: number;
  water: { glasses: number; target: number };
  money: { spent: number; dailyLimit: number | null };
  mood: number | null;
};

/** Mirror of kairo-api/src/report/daily.ts `DailyReport`. */
export type DailyReport = {
  source: 'ai' | 'rules';
  reason?: string;
  headline: string;
  feedback: string[];
  focus: string;
  score: number;
  facts: { area: string; label: string; value: string; status: 'good' | 'short' | 'none' }[];
};

type ReportState = {
  /** The latest report, for the day it was made. */
  latest: { day: string; at: number; report: DailyReport } | null;
  fetch: (input: DayInput) => Promise<DailyReport>;
  reset: () => void;
};

export const useReport = create<ReportState>()(
  persist(
    (set) => ({
      latest: null,
      fetch: async (input) => {
        const { report } = await api<{ report: DailyReport }>('/v1/report/daily', { method: 'POST', json: input });
        set({ latest: { day: input.day, at: Date.now(), report } });
        return report;
      },
      reset: () => set({ latest: null }),
    }),
    { name: 'kairo-report', storage: createJSONStorage(() => kvStorage), version: 1 },
  ),
);

/** Today's totals across every section, ready to send for the daily report. Null until there is a plan. */
export function useDayInput(): DayInput | null {
  const { quests, training, workedOutToday } = useToday();
  const done = useGame((s) => s.done);
  const activeDays = useGame((s) => s.activeDays);
  const plan = useGame((s) => s.plan);
  const meals = useLogs((s) => s.meals);
  const glasses = useWater((s) => s.days[dayKey()] ?? 0);
  const entries = useJournal((s) => s.entries);
  const m = useMonthMoney();
  if (!plan || !m) return null;

  const today = dayKey();
  const daily = quests.filter((q) => q.cadence === 'daily');
  const cleared = daily.filter((q) => (done[periodKey(q)] ?? []).includes(q.id));
  const todayMeals = visible(meals).filter((x) => x.day === today);
  const entry = Object.values(entries).find((e) => e.day === today);
  const mood = entry?.insight?.mood ?? entry?.mood ?? null;
  return {
    day: today,
    currency: m.currency,
    quests: { done: cleared.length, total: daily.length, xp: cleared.reduce((n, q) => n + q.xp, 0) },
    streak: streak(activeDays),
    training: { planned: !!training && !training.rest, done: workedOutToday, day: training && !training.rest ? training.name.slice(0, 40) : undefined },
    protein: { grams: todayMeals.reduce((n, x) => n + x.proteinG, 0), target: plan.diet.dailyProteinG },
    calories: todayMeals.reduce((n, x) => n + x.calories, 0),
    water: { glasses, target: WATER_GLASSES },
    money: { spent: m.txns.filter((t) => t.type === 'expense' && !t.billId && t.day === today).reduce((n, t) => n + t.amount, 0), dailyLimit: m.dailyLimit === null ? null : Math.round(m.dailyLimit) },
    mood: mood && mood >= 1 && mood <= 5 ? mood : null,
  };
}
