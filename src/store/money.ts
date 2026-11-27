import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { api } from '@/lib/api';
import { kvStorage } from '@/lib/kv';
import type { Txn } from '@/store/logs';

/** Mirror of kairo-api/src/money/insight.ts `MoneyInsight`. */
export type MoneyInsight = {
  source: 'ai' | 'rules';
  reason?: string;
  headline: string;
  observations: string[];
  tips: string[];
  facts: { spent: number; budget: number; projected: number; onTrack: boolean; savedSoFar: number; top: { name: string; total: number; sharePct: number }[] };
};

type MoneyState = {
  /** The latest read, for the month it was made in. */
  latest: { month: string; at: number; insight: MoneyInsight } | null;
  check: (input: { month: string; currency: string; income: number; saveTarget: number; txns: Txn[] }) => Promise<MoneyInsight>;
  reset: () => void;
};

/** Category totals for this month. Only totals leave the phone, never notes. */
export function categoryTotals(txns: Txn[]) {
  const by = new Map<string, { total: number; count: number }>();
  for (const t of txns) {
    if (t.type !== 'expense') continue;
    const k = t.category.trim().slice(0, 40) || 'Other';
    const cur = by.get(k) ?? { total: 0, count: 0 };
    by.set(k, { total: cur.total + t.amount, count: cur.count + 1 });
  }
  return [...by.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 20);
}

export const useMoney = create<MoneyState>()(
  persist(
    (set) => ({
      latest: null,
      check: async ({ month, currency, income, saveTarget, txns }) => {
        const now = new Date();
        const { insight } = await api<{ insight: MoneyInsight }>('/v1/money/insight', {
          method: 'POST',
          json: {
            month,
            currency,
            income,
            saveTarget,
            dayOfMonth: now.getDate(),
            daysInMonth: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
            categories: categoryTotals(txns),
          },
        });
        set({ latest: { month, at: Date.now(), insight } });
        return insight;
      },
      reset: () => set({ latest: null }),
    }),
    { name: 'kairo-money', storage: createJSONStorage(() => kvStorage), version: 1 },
  ),
);
