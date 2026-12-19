import * as Crypto from 'expo-crypto';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/persist-storage';
import { deletedRow, editedRow, mergeRemote } from '@/lib/ledger';
import { dayKey } from '@/lib/progress';
import { mealAtQty, qtyOf, txnAtQty } from '@/lib/repeat';
import type { LoggedSet } from '@/lib/train/sets';

/** sets/reps/weightKg summarise the exercise (work sets, heaviest set); `log` has every set from a live workout. See lib/train/sets. */
export type Exercise = { name: string; sets: number; reps: number; weightKg: number; exerciseId?: string; log?: LoggedSet[] };
/** `durationMin`, `templateId`, `routineId`: set by a live workout from Train. */
export type Workout = { id: string; day: string; at: number; title: string; exercises: Exercise[]; notes?: string; durationMin?: number; templateId?: string; routineId?: string };
/** proteinG and calories are totals; `qty` is how many servings went into them ("Coffee ×2", missing = 1). See lib/repeat. */
export type Meal = { id: string; day: string; at: number; name: string; proteinG: number; calories: number; qty?: number };
/** `billId` + `billMonth` (YYYY-MM): this expense pays that fixed bill for that month. */
/** `amount` is the total; `qty` is how many times it was logged that day (missing = 1). */
/** `basketId`: the basket it is grouped under ("Trip"), see Basket. Only a tag: no total depends on it. */
export type Txn = { id: string; day: string; at: number; type: 'expense' | 'income'; amount: number; category: string; note?: string; billId?: string; billMonth?: string; qty?: number; basketId?: string };
/**
 * A user-made group for spends or income ("Trip", "Freelance"). Deleting one leaves its entries where they
 * are (budget, history) and they show in no basket; Undo brings it back with them. See lib/ledger basketTotals.
 */
export type Basket = { id: string; day: string; at: number; name: string; type: 'expense' | 'income' };

type Meta = { updatedAt: number; deleted: boolean; dirty: boolean };
type Kinds = { workouts: Workout; meals: Meal; transactions: Txn; baskets: Basket };
export type LogKind = keyof Kinds;
type Table<T> = Record<string, T & Meta>;

type LogsState = { [K in LogKind]: Table<Kinds[K]> } & {
  add: <K extends LogKind>(kind: K, data: Omit<Kinds[K], 'id' | 'day' | 'at'>) => Kinds[K];
  /** Change a logged row in place. It keeps its id, day and time, and syncs as the newer version. */
  update: <K extends LogKind>(kind: K, id: string, patch: Partial<Omit<Kinds[K], 'id' | 'day' | 'at'>>) => void;
  remove: (kind: LogKind, id: string) => void;
  /** Undo a delete: the row comes back as it was and syncs as the newer version. */
  restore: (kind: LogKind, id: string) => void;
  applyRemote: (kind: LogKind, id: string, data: unknown, updatedAt: number, deleted: boolean) => void;
  markClean: (kind: LogKind, id: string, updatedAt: number) => void;
  /** markClean for a whole sync batch in one store update. */
  markCleanMany: (rows: { kind: LogKind; id: string; updatedAt: number }[]) => void;
  reset: () => void;
};

const empty = { workouts: {}, meals: {}, transactions: {}, baskets: {} };

/** Offline-first log of everything the user records. Every row carries sync metadata. */
export const useLogs = create<LogsState>()(
  persist(
    (set, get) => ({
      ...empty,

      add: (kind, data) => {
        const now = Date.now();
        const row = { ...data, id: Crypto.randomUUID(), day: dayKey(), at: now } as Kinds[typeof kind];
        set({ [kind]: { ...get()[kind], [row.id]: { ...row, updatedAt: now, deleted: false, dirty: true } } } as Partial<LogsState>);
        return row;
      },

      update: (kind, id, patch) => {
        const row = get()[kind][id];
        if (!row || row.deleted) return;
        set({ [kind]: { ...get()[kind], [id]: editedRow(row as never, patch as never, Date.now()) } } as Partial<LogsState>);
      },

      remove: (kind, id) => {
        const row = get()[kind][id];
        if (!row || row.deleted) return;
        set({ [kind]: { ...get()[kind], [id]: deletedRow(row, Date.now()) } } as Partial<LogsState>);
      },

      restore: (kind, id) => {
        const row = get()[kind][id];
        if (!row || !row.deleted) return;
        set({ [kind]: { ...get()[kind], [id]: { ...row, deleted: false, updatedAt: Date.now(), dirty: true } } } as Partial<LogsState>);
      },

      applyRemote: (kind, id, data, updatedAt, deleted) => {
        const next = mergeRemote(get()[kind] as Record<string, Meta & { id: string }>, id, data, updatedAt, deleted);
        if (next !== get()[kind]) set({ [kind]: next } as Partial<LogsState>);
      },

      markClean: (kind, id, updatedAt) => {
        const row = get()[kind][id];
        if (row && row.updatedAt === updatedAt) set({ [kind]: { ...get()[kind], [id]: { ...row, dirty: false } } } as Partial<LogsState>);
      },

      markCleanMany: (rows) => {
        if (!rows.length) return;
        const next: Partial<Pick<LogsState, LogKind>> = {};
        for (const { kind, id, updatedAt } of rows) {
          const table = (next[kind] ?? get()[kind]) as Table<Kinds[LogKind]>;
          const row = table[id];
          if (row && row.updatedAt === updatedAt && row.dirty) (next as Record<string, unknown>)[kind] = { ...table, [id]: { ...row, dirty: false } };
        }
        if (Object.keys(next).length) set(next as Partial<LogsState>);
      },

      reset: () => set(empty),
    }),
    { name: 'kairo-logs', storage: persistStorage(), version: 1 },
  ),
);

/** `by` more of a meal or money row: "Coffee" becomes "Coffee ×2" with doubled totals. Returns the new count. */
export function addAnother(kind: 'meals' | 'transactions', id: string, by = 1): number {
  const s = useLogs.getState();
  const row = s[kind][id];
  if (!row || row.deleted) return 0;
  const next = qtyOf(row) + Math.max(1, Math.round(by));
  if (kind === 'meals') s.update('meals', id, mealAtQty(row as Meal, next));
  else s.update('transactions', id, txnAtQty(row as Txn, next));
  return next;
}

/** Visible rows, newest first. */
export function visible<T extends { at: number }>(table: Record<string, T & Meta>): T[] {
  return Object.values(table)
    .filter((r) => !r.deleted)
    .sort((a, b) => b.at - a.at);
}

/** Strip sync metadata before sending a row to the server. */
export function payload(row: Meta & Record<string, unknown>) {
  const { updatedAt: _u, deleted: _d, dirty: _x, ...data } = row;
  return data;
}
