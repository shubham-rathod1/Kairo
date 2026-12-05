/**
 * Repeat logs. Logging the same thing twice in a day ("Coffee" at 9 and at 4) used to make two rows.
 * Now the second one counts on the first: one row "Coffee ×2". A row's numbers (protein, calories,
 * amount) are always the totals, so every sum in the app and on the server stays right and older app
 * versions read the rows as before; `qty` only says how many went into it (missing = 1).
 */

type MealLike = { id: string; day: string; name: string; proteinG: number; calories: number; qty?: number; deleted?: boolean };
type TxnLike = { id: string; day: string; type: 'expense' | 'income'; amount: number; category: string; note?: string; billId?: string; qty?: number; deleted?: boolean };

/** Same as itemKey in lib/items (kept here so this file has no imports and tests run it directly). */
const itemKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');

export const qtyOf = (row: { qty?: number }) => Math.max(1, Math.round(row.qty ?? 1));

/** "Coffee ×2", or the name alone for one. */
export const withQty = (label: string, row: { qty?: number }) => (qtyOf(row) > 1 ? `${label} ×${qtyOf(row)}` : label);

const close = (a: number, b: number) => Math.abs(a - b) < 0.5;

/** Today's row for the same meal with the same numbers per serving, if there is one. */
export function repeatMeal<M extends MealLike>(rows: M[], meal: { name: string; proteinG: number; calories: number }, day: string): M | undefined {
  const key = itemKey(meal.name);
  return rows.find((r) => !r.deleted && r.day === day && itemKey(r.name) === key && close(r.proteinG / qtyOf(r), meal.proteinG) && close(r.calories / qtyOf(r), meal.calories));
}

/** Today's row for the same expense or income (same type, category, note and amount each), never a bill payment. */
export function repeatTxn<T extends TxnLike>(rows: T[], txn: { type: string; amount: number; category: string; note?: string; billId?: string }, day: string): T | undefined {
  if (txn.billId) return undefined;
  return rows.find(
    (r) =>
      !r.deleted &&
      !r.billId &&
      r.day === day &&
      r.type === txn.type &&
      itemKey(r.category) === itemKey(txn.category) &&
      itemKey(r.note ?? '') === itemKey(txn.note ?? '') &&
      Math.abs(r.amount / qtyOf(r) - txn.amount) < 0.005,
  );
}

const round2 = (n: number) => Math.round(n * 100) / 100;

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
