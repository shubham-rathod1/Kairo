import { billFor } from '@/lib/bill-actions';
import { foodChanged, itemKey } from '@/lib/items';
import { dayKey } from '@/lib/progress';
import { isExpenseQuest, isProteinQuest } from '@/lib/quests';
import { mealAtQty, planMeal, planTxn, qtyOf, txnAtQty } from '@/lib/repeat';
import { useGame, type ActiveQuest } from '@/store/game';
import { useItems } from '@/store/items';
import { addAnother, useLogs, visible, type Meal, type Txn } from '@/store/logs';

/**
 * The one way to log a meal or money entry, used by the Log meal and Log money screens, Quick Picks and
 * Kairo chat, so an entry behaves the same wherever it comes from: same store, Quick Picks, bill matching,
 * auto-ticked quests, and the repeat rule (lib/repeat): the same thing again that day counts on the first
 * row ("Coffee ×2"), never a second row. test/repeat.test.ts checks no screen writes a meal or entry around it.
 */

/** Ticks the protein quest once today's protein reaches the plan's target. */
export function proteinCheck(): ActiveQuest | null {
  const today = visible(useLogs.getState().meals).filter((m) => m.day === dayKey());
  const target = useGame.getState().plan?.diet.dailyProteinG ?? null;
  return target && today.reduce((n, m) => n + m.proteinG, 0) >= target ? useGame.getState().autoComplete(isProteinQuest) : null;
}

/**
 * Log a meal. `data` is one serving; `servings` how many. It joins My meals (`updateSaved` replaces the saved
 * numbers, otherwise a known food keeps them), and reaching the protein target ticks the protein quest.
 * `prev` is the row as it was before when it counted on one, so an undo can put it back.
 */
export function logMealEntry(
  data: { name: string; proteinG: number; calories: number },
  opts: { servings?: number; updateSaved?: boolean } = {},
): { row: Meal; prev: Meal | null; cleared: ActiveQuest | null; timesToday: number } {
  const logs = useLogs.getState();
  const plan = planMeal(visible(logs.meals), data, dayKey(), opts.servings ?? 1);
  let row: Meal;
  if (plan.kind === 'count') {
    logs.update('meals', plan.row.id, plan.patch);
    row = useLogs.getState().meals[plan.row.id];
  } else row = logs.add('meals', plan.data);
  const known = useItems.getState().foods[itemKey(data.name)];
  const one = { name: data.name.trim(), proteinG: data.proteinG, calories: data.calories };
  useItems.getState().saveFood(one, { keepValues: !!known && foodChanged(known, one.calories, one.proteinG) && !opts.updateSaved });
  return { row, prev: plan.kind === 'count' ? { ...plan.row } : null, cleared: proteinCheck(), timesToday: qtyOf(row) };
}

/**
 * Save an edited meal (totals). Renamed to a meal already on that day, it joins that row instead of
 * leaving two: returns the id of the row that holds it now.
 */
export function editMealEntry(id: string, totals: { name: string; proteinG: number; calories: number; qty: number }): string {
  const logs = useLogs.getState();
  const row = logs.meals[id];
  if (!row || row.deleted) return id;
  logs.update('meals', id, totals);
  const q = Math.max(1, totals.qty);
  const plan = planMeal(visible(useLogs.getState().meals), { name: totals.name, proteinG: totals.proteinG / q, calories: totals.calories / q }, row.day, q, id);
  if (plan.kind === 'new') return id;
  logs.update('meals', plan.row.id, plan.patch);
  logs.remove('meals', id);
  return plan.row.id;
}

/**
 * Log an expense or income; `data.amount` is each, `times` how many. An expense that is really an unpaid
 * bill ("Rent") is that bill's payment, so it ticks the bill instead of counting twice; any other entry
 * with a note joins Quick Picks. Every expense comes off Left to spend and ticks the "log expenses" quest.
 */
export function logMoneyEntry(
  data: { type: 'expense' | 'income'; amount: number; category: string; note?: string; basketId?: string },
  times = 1,
): { row: Txn; prev: Txn | null; bill: string | null; cleared: ActiveQuest | null } {
  const logs = useLogs.getState();
  const bill = data.type === 'expense' ? billFor(data.note, data.category, data.amount) : null;
  let row: Txn;
  let prev: Txn | null = null;
  if (bill) row = logs.add('transactions', { ...data, billId: bill.billId, billMonth: bill.billMonth });
  else {
    const plan = planTxn(visible(logs.transactions), data, dayKey(), times);
    if (plan.kind === 'count') {
      prev = { ...plan.row };
      logs.update('transactions', plan.row.id, plan.patch);
      row = useLogs.getState().transactions[plan.row.id];
    } else row = logs.add('transactions', plan.data);
    // Quick Picks keep what the entry is, not the basket: "Coffee" is the same pick on a trip or at home.
    if (data.note) useItems.getState().saveMoney({ type: data.type, amount: data.amount, category: data.category, note: data.note });
  }
  const cleared = data.type === 'expense' ? useGame.getState().autoComplete(isExpenseQuest) : null;
  return { row, prev, bill: bill?.name ?? null, cleared };
}

/**
 * Save an edited entry (amount is the total). Changed to match another entry that day, it joins that row.
 * `basketId: undefined` takes it out of its basket; leaving the key out keeps the basket it had.
 */
export function editMoneyEntry(id: string, data: { type: 'expense' | 'income'; amount: number; category: string; note?: string; qty?: number; basketId?: string }): string {
  const logs = useLogs.getState();
  const row = logs.transactions[id];
  if (!row || row.deleted) return id;
  logs.update('transactions', id, data);
  if (row.billId) return id;
  const q = Math.max(1, data.qty ?? qtyOf(row));
  const basketId = 'basketId' in data ? data.basketId : row.basketId;
  const plan = planTxn(visible(useLogs.getState().transactions), { ...data, basketId, amount: data.amount / q }, row.day, q, id);
  if (plan.kind === 'new') return id;
  logs.update('transactions', plan.row.id, plan.patch);
  logs.remove('transactions', id);
  return plan.row.id;
}

/**
 * The counter on a logged row (Fuel meals, Wealth Daily): one more or one less of the same, with the
 * quest it can tick. Returns the new count. At 1 the row's minus is a bin, so `countLess` never goes below 1.
 */
export function countMore(kind: 'meals' | 'transactions', id: string): { qty: number; cleared: ActiveQuest | null } {
  const qty = addAnother(kind, id);
  const row = useLogs.getState().transactions[id];
  const cleared = kind === 'meals' ? proteinCheck() : row?.type === 'expense' ? useGame.getState().autoComplete(isExpenseQuest) : null;
  return { qty, cleared };
}

/** One less; see countMore. */
export function countLess(kind: 'meals' | 'transactions', id: string): number {
  const logs = useLogs.getState();
  const row = logs[kind][id];
  if (!row || row.deleted || qtyOf(row) <= 1) return row ? qtyOf(row) : 0;
  if (kind === 'meals') logs.update('meals', id, mealAtQty(row as Meal, qtyOf(row) - 1));
  else logs.update('transactions', id, txnAtQty(row as Txn, qtyOf(row) - 1));
  return qtyOf(row) - 1;
}
