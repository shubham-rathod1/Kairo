/**
 * Pure money and log maths, kept free of imports so it runs under `node --test` (see test/).
 * The Wealth screen and the spending check both read from here, so an edit or delete moves both.
 */

import type { Bill } from './bills';

export type TxnLike = { type: 'expense' | 'income'; amount: number; category: string; day: string };
export type RowMeta = { updatedAt: number; deleted: boolean; dirty: boolean };

/** Category totals for the given expenses. Only totals leave the phone, never notes. */
export function categoryTotals(txns: TxnLike[]) {
  const by = new Map<string, { total: number; count: number }>();
  for (const t of txns) {
    if (t.type !== 'expense') continue;
    const k = t.category.trim().slice(0, 40) || 'Other';
    const cur = by.get(k) ?? { total: 0, count: 0 };
    by.set(k, { total: cur.total + t.amount, count: cur.count + 1 });
  }
  return [...by.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
    .slice(0, 20);
}

/**
 * This month's spend, extra income and what is left, from the visible (not deleted) rows.
 * `share` pro-rates the planned budget (income minus saving) for the month the user joined, see
 * monthShare. Income logged this month is money in hand, so it is added in full.
 */
export function monthSummary<T extends TxnLike>(txns: T[], month: string, monthlyIncome: number, saveTarget: number, share = 1, opts: { bills?: number; addIncome?: boolean } = {}) {
  const { bills = 0, addIncome = true } = opts;
  const inMonth = txns.filter((t) => t.day.slice(0, 7) === month);
  const spent = inMonth.filter((t) => t.type === 'expense').reduce((n, t) => n + t.amount, 0);
  const extraIncome = inMonth.filter((t) => t.type === 'income').reduce((n, t) => n + t.amount, 0);
  const budget = Math.max(0, Math.round((monthlyIncome - saveTarget - bills) * share) + (addIncome ? extraIncome : 0));
  const expenses = inMonth.filter((t) => t.type === 'expense').length;
  return { inMonth, spent, extraIncome, budget, left: budget - spent, expenses };
}

/**
 * How the user wants "left to spend" worked out, set on Wealth > Budget setup. Missing means the plan's
 * defaults: save the plan's % of income, no fixed bills, and income logged this month adds to the budget.
 */
export type MoneySetup = {
  /** 'pct': save `save` % of income; 'amount': save a fixed `save` a month. */
  saveMode: 'pct' | 'amount';
  save: number;
  /**
   * Older versions: one total for rent, EMIs and subscriptions, taken off the budget up front. Now each
   * bill is in `billList` and comes off when ticked paid; a total here is moved into one bill (see legacyBill).
   */
  bills: number;
  /** Fixed monthly bills, ticked off on Wealth > Bills. */
  billList?: Bill[];
  /** Add income logged this month (a bonus, a refund) to what is left to spend. */
  addIncome: boolean;
  /** When it was last changed (ms), so the newer of two phones wins. */
  at: number;
};

/** The monthly saving, bills and income rule the budget uses: the user's setup, else the plan's. */
export function moneyRules(setup: MoneySetup | null | undefined, monthlyIncome: number, plan: { saveTargetPct: number; monthlySaveTarget: number }) {
  if (!setup) return { saveTarget: plan.monthlySaveTarget, savePct: plan.saveTargetPct, bills: 0, addIncome: true, custom: false };
  const saveTarget = Math.max(0, Math.round(setup.saveMode === 'pct' ? (monthlyIncome * Math.min(100, setup.save)) / 100 : setup.save));
  const savePct = monthlyIncome > 0 ? Math.round((saveTarget / monthlyIncome) * 100) : 0;
  return { saveTarget, savePct, bills: Math.max(0, Math.round(setup.bills)), addIncome: setup.addIncome, custom: true };
}

/** The day the user started (YYYY-MM-DD): the earliest of the known dates, else today. */
export function startDay(candidates: (string | null | undefined)[], today: string): string {
  const known = candidates.filter((d): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  return known[0] ?? today;
}

/**
 * How much of `month` (YYYY-MM) the user has been here for: in the month they started it counts
 * the days from the start day to month end (joining on the 21st of a 30-day month gives 10/30);
 * every other month is a full month.
 */
export function monthShare(month: string, start: string): number {
  if (start.slice(0, 7) !== month) return 1;
  const [y, m, d] = start.split('-').map(Number) as [number, number, number];
  const days = new Date(y, m, 0).getDate();
  return (days - d + 1) / days;
}

/**
 * What a spending check was based on. If the user edits or deletes an entry afterwards this changes,
 * and the app says the read is out of date instead of showing old numbers as current.
 */
export function spendingBasis(input: { income: number; saveTarget: number; txns: TxnLike[] }) {
  return JSON.stringify([input.income, input.saveTarget, categoryTotals(input.txns).map((c) => [c.name, c.total, c.count])]);
}

/**
 * An edited copy of a logged row. The id, day and time it was logged stay; updatedAt always moves
 * forward so last-write-wins sync keeps the edit, and the row is marked for the next push.
 */
export function editedRow<T extends { id: string; day: string; at: number } & RowMeta>(row: T, patch: Partial<Omit<T, 'id' | 'day' | 'at' | keyof RowMeta>>, now: number): T {
  return { ...row, ...patch, id: row.id, day: row.day, at: row.at, updatedAt: Math.max(now, row.updatedAt + 1), deleted: false, dirty: true };
}

/** A deleted copy (a tombstone) that sync sends so other phones and the server drop it too. */
export function deletedRow<T extends RowMeta>(row: T, now: number): T {
  return { ...row, deleted: true, dirty: true, updatedAt: Math.max(now, row.updatedAt + 1) };
}

/**
 * A row pulled from the server, merged into the local table. Last write wins on updatedAt: a newer
 * local edit or delete is kept (it is pushed on the next sync). Only that one id changes; every
 * other row, income or expense, stays as it is.
 */
export function mergeRemote<T extends RowMeta & { id: string }>(table: Record<string, T>, id: string, data: unknown, updatedAt: number, deleted: boolean): Record<string, T> {
  const local = table[id];
  if (local && local.updatedAt > updatedAt) return table;
  return { ...table, [id]: { ...(data as object), id, updatedAt, deleted, dirty: false } as T };
}

/**
 * A basket: a name the user groups entries under ("Trip", "Freelance"), for spends or for income.
 * Baskets are only a tag on entries (Txn.basketId). They never change the budget, Left to spend or any
 * other total above: a spend in "Trip" counts in the month exactly as it did before.
 */
export type BasketLike = { id: string; name: string; type: 'expense' | 'income'; at: number };

/** The live basket an entry is in, or null. An entry whose basket was deleted is simply in none. */
export function basketOf<B extends BasketLike>(baskets: B[], txn: { type: string; basketId?: string }): B | null {
  if (!txn.basketId) return null;
  return baskets.find((b) => b.id === txn.basketId && b.type === txn.type) ?? null;
}

/** A basket of this type with this name already ("trip" and " Trip " are one), so creating it twice reuses it. */
export function sameBasket<B extends BasketLike>(baskets: B[], name: string, type: 'expense' | 'income'): B | undefined {
  const key = name.trim().replace(/\s+/g, ' ').toLowerCase();
  return key ? baskets.find((b) => b.type === type && b.name.trim().replace(/\s+/g, ' ').toLowerCase() === key) : undefined;
}

/**
 * Each basket with what is in it: its entries (newest first), the all-time total and this month's.
 * `txns` are the visible (not deleted) rows. Only entries of the basket's own type count, so an entry
 * switched from spend to income later leaves a spend basket. Newest basket first.
 */
export function basketTotals<B extends BasketLike, T extends TxnLike & { basketId?: string; at: number }>(baskets: B[], txns: T[], month: string) {
  return [...baskets]
    .sort((a, b) => b.at - a.at)
    .map((basket) => {
      const rows = txns.filter((t) => t.basketId === basket.id && t.type === basket.type).sort((a, b) => b.at - a.at);
      const total = Math.round(rows.reduce((n, t) => n + t.amount, 0) * 100) / 100;
      const thisMonth = Math.round(rows.filter((t) => t.day.slice(0, 7) === month).reduce((n, t) => n + t.amount, 0) * 100) / 100;
      return { basket, rows, total, thisMonth, count: rows.length };
    });
}
