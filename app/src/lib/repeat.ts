/**
 * The repeat-log rule, used by every way of logging (Log meal, Log money, Quick Picks, Kairo chat):
 * logging the same thing again on the same day never makes a second row. It counts on the first one,
 * "Coffee ×2". A row's numbers (protein, calories, amount) are always the totals, so every sum in the
 * app and on the server stays right and older app versions read the rows as before; `qty` only says
 * how many went into it (missing = 1). Apply it through lib/log-entry, never with a bare `add`.
 */

type MealLike = { id: string; day: string; name: string; proteinG: number; calories: number; qty?: number; deleted?: boolean };
type TxnLike = { id: string; day: string; type: 'expense' | 'income'; amount: number; category: string; note?: string; billId?: string; qty?: number; deleted?: boolean; basketId?: string };

/**
 * One word in a form its plural shares: "eggs"/"egg", "berries"/"berry", "tomatoes"/"tomato",
 * "cookies"/"cookie", "glasses"/"glass" each come out the same. Not a dictionary word, only a match key.
 */
function stem(word: string): string {
  let w = word;
  if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = /(sses|ches|shes|xes|zes|oes)$/.test(w) ? w.slice(0, -2) : w.slice(0, -1);
  if (w.length > 2 && /[^aeiou]y$/.test(w)) w = `${w.slice(0, -1)}i`;
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

/**
 * The name two logs share when they are the same thing: case, spacing, punctuation and plurals don't
 * matter, so "Boiled Eggs", " boiled  egg " and "boiled-egg." are one item.
 */
export const sameKey = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map(stem)
    .join(' ');

export const qtyOf = (row: { qty?: number }) => Math.max(1, Math.round(row.qty ?? 1));

/** "Coffee ×2", or the name alone for one. */
export const withQty = (label: string, row: { qty?: number }) => (qtyOf(row) > 1 ? `${label} ×${qtyOf(row)}` : label);

/** Today's row for the same meal (same name, see sameKey), whatever its numbers: the new one counts on it. */
export function repeatMeal<M extends MealLike>(rows: M[], meal: { name: string }, day: string, skipId?: string): M | undefined {
  const key = sameKey(meal.name);
  if (!key) return undefined;
  return rows.find((r) => !r.deleted && r.id !== skipId && r.day === day && sameKey(r.name) === key);
}

/**
 * Today's row for the same expense or income, never a bill payment. With a note the note names it
 * ("Coffee" is one item whatever it cost this time); without one it is the same category and amount.
 */
export function repeatTxn<T extends TxnLike>(rows: T[], txn: { type: string; amount: number; category: string; note?: string; billId?: string; basketId?: string }, day: string, skipId?: string): T | undefined {
  if (txn.billId) return undefined;
  const note = sameKey(txn.note ?? '');
  return rows.find((r) => {
    if (r.deleted || r.billId || r.id === skipId || r.day !== day || r.type !== txn.type) return false;
    // "Coffee" in the Trip basket and a "Coffee" in none are two rows, so neither basket's total moves.
    if ((r.basketId ?? '') !== (txn.basketId ?? '')) return false;
    if (note) return sameKey(r.note ?? '') === note;
    return !sameKey(r.note ?? '') && sameKey(r.category) === sameKey(txn.category) && Math.abs(r.amount / qtyOf(r) - txn.amount) < 0.005;
  });
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The patch that counts `times` more of a meal on `row`, adding these numbers per serving to its totals. */
export function mealPlus(row: Pick<MealLike, 'proteinG' | 'calories' | 'qty'>, each: { proteinG: number; calories: number }, times = 1) {
  const t = Math.max(1, Math.round(times));
  return { qty: qtyOf(row) + t, proteinG: Math.round(row.proteinG + each.proteinG * t), calories: Math.round(row.calories + each.calories * t) };
}

/** The patch that counts `times` more of an entry on `row`, adding this amount each to its total. */
export function txnPlus(row: Pick<TxnLike, 'amount' | 'qty'>, amountEach: number, times = 1) {
  const t = Math.max(1, Math.round(times));
  return { qty: qtyOf(row) + t, amount: round2(row.amount + amountEach * t) };
}

/**
 * What logging a meal does: count on today's same row, or make a new one. `each` is per serving;
 * the new row's numbers are totals. Pure, so every path is tested once (test/repeat.test.ts).
 */
export function planMeal<M extends MealLike>(rows: M[], each: { name: string; proteinG: number; calories: number }, day: string, servings = 1, skipId?: string) {
  const s = Math.max(1, Math.round(servings));
  const again = repeatMeal(rows, each, day, skipId);
  if (again) return { kind: 'count' as const, row: again, patch: mealPlus(again, each, s) };
  return { kind: 'new' as const, data: { name: each.name.trim(), proteinG: Math.round(each.proteinG * s), calories: Math.round(each.calories * s), ...(s > 1 ? { qty: s } : {}) } };
}

/** What logging an expense or income does: count on today's same row, or make a new one. `txn.amount` is each. */
export function planTxn<T extends TxnLike>(rows: T[], txn: { type: 'expense' | 'income'; amount: number; category: string; note?: string; basketId?: string }, day: string, times = 1, skipId?: string) {
  const t = Math.max(1, Math.round(times));
  const again = repeatTxn(rows, txn, day, skipId);
  if (again) return { kind: 'count' as const, row: again, patch: txnPlus(again, txn.amount, t) };
  return { kind: 'new' as const, data: { ...txn, amount: round2(txn.amount * t), ...(t > 1 ? { qty: t } : {}) } };
}

/** The patch that sets a meal row to `qty` servings, scaling its totals from its own per-serving numbers. */
export function mealAtQty(row: Pick<MealLike, 'proteinG' | 'calories' | 'qty'>, qty: number) {
  const q = Math.max(1, Math.round(qty));
  const was = qtyOf(row);
  return { qty: q, proteinG: Math.round((row.proteinG / was) * q), calories: Math.round((row.calories / was) * q) };
}

/** The patch that sets a money row to `qty` times its amount each. */
export function txnAtQty(row: Pick<TxnLike, 'amount' | 'qty'>, qty: number) {
  const q = Math.max(1, Math.round(qty));
  return { qty: q, amount: round2((row.amount / qtyOf(row)) * q) };
}
