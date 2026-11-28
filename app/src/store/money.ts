import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { api } from '@/lib/api';
import { kvStorage } from '@/lib/kv';
import { categoryTotals, spendingBasis } from '@/lib/ledger';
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
  /** basis: what the read was made from (see spendingBasis), so an edit or delete shows it is out of date. */
  latest: { month: string; at: number; basis?: string; insight: MoneyInsight } | null;
  check: (input: { month: string; currency: string; income: number; saveTarget: number; txns: Txn[] }) => Promise<MoneyInsight>;
  reset: () => void;
};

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
        set({ latest: { month, at: Date.now(), basis: spendingBasis({ income, saveTarget, txns }), insight } });
        return insight;
      },
      reset: () => set({ latest: null }),
    }),
    { name: 'kairo-money', storage: createJSONStorage(() => kvStorage), version: 1 },
  ),
);
