/**
 * Pure money and log maths, kept free of imports so it runs under `node --test` (see test/).
 * The Wealth screen and the spending check both read from here, so an edit or delete moves both.
 */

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

/** This month's spend, extra income and what is left, from the visible (not deleted) rows. */
export function monthSummary<T extends TxnLike>(txns: T[], month: string, monthlyIncome: number, saveTarget: number) {
  const inMonth = txns.filter((t) => t.day.slice(0, 7) === month);
  const spent = inMonth.filter((t) => t.type === 'expense').reduce((n, t) => n + t.amount, 0);
  const extraIncome = inMonth.filter((t) => t.type === 'income').reduce((n, t) => n + t.amount, 0);
  const budget = Math.max(0, monthlyIncome + extraIncome - saveTarget);
  return { inMonth, spent, extraIncome, budget, left: budget - spent };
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
