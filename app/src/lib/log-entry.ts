import { billFor } from '@/lib/bill-actions';
import { foodChanged, itemKey } from '@/lib/items';
import { dayKey } from '@/lib/progress';
import { isExpenseQuest, isProteinQuest } from '@/lib/quests';
import { useGame, type ActiveQuest } from '@/store/game';
import { useItems } from '@/store/items';
import { qtyOf, repeatMeal, repeatTxn } from '@/lib/repeat';
import { addAnother, useLogs, visible, type Meal, type Txn } from '@/store/logs';

/**
 * Logging a meal or money entry the same way everywhere: the Log meal and Log money screens' rules,
 * used by Kairo chat so an entry it logs behaves exactly like one typed in (same store, Quick Picks,
 * bill matching and auto-ticked quests).
 */

/**
 * Log a new meal: it joins My meals, and reaching the protein target ticks the protein quest. The same meal
 * already logged today counts on that row ("Coffee ×2"), like the Log meal screen; `prev` is the row as it
 * was before, so an undo can put it back.
 */
export function logMealEntry(data: { name: string; proteinG: number; calories: number }): { row: Meal; prev: Meal | null; cleared: ActiveQuest | null; timesToday: number } {
  const again = repeatMeal(visible(useLogs.getState().meals), data, dayKey());
  let row: Meal;
  if (again) {
    addAnother('meals', again.id);
    row = useLogs.getState().meals[again.id];
  } else row = useLogs.getState().add('meals', data);
  const known = useItems.getState().foods[itemKey(data.name)];
  useItems.getState().saveFood(data, { keepValues: !!known && foodChanged(known, data.calories, data.proteinG) });
  const today = visible(useLogs.getState().meals).filter((m) => m.day === dayKey());
  const target = useGame.getState().plan?.diet.dailyProteinG ?? null;
  const cleared = target && today.reduce((n, m) => n + m.proteinG, 0) >= target ? useGame.getState().autoComplete(isProteinQuest) : null;
  const timesToday = today.filter((m) => itemKey(m.name) === itemKey(data.name)).reduce((n, m) => n + qtyOf(m), 0);
  return { row, prev: again ? { ...again } : null, cleared, timesToday };
}

/**
 * Log a new expense or income. An expense that is really an unpaid bill ("Rent") is that bill's payment,
 * so it ticks the bill instead of counting twice; any other entry with a note joins Quick Picks.
 * Every expense comes off Left to spend and ticks the "log expenses" quest.
 */
export function logMoneyEntry(data: { type: 'expense' | 'income'; amount: number; category: string; note?: string }): { row: Txn; prev: Txn | null; bill: string | null; cleared: ActiveQuest | null } {
  const bill = data.type === 'expense' ? billFor(data.note, data.category, data.amount) : null;
  // The same entry again today counts on the first row ("Coffee ×2"), like the Log money screen.
  const again = bill ? undefined : repeatTxn(visible(useLogs.getState().transactions), data, dayKey());
  let row: Txn;
  if (again) {
    addAnother('transactions', again.id);
    row = useLogs.getState().transactions[again.id];
  } else row = useLogs.getState().add('transactions', bill ? { ...data, billId: bill.billId, billMonth: bill.billMonth } : data);
  if (!bill && data.note) useItems.getState().saveMoney({ type: data.type, amount: data.amount, category: data.category, note: data.note });
  const cleared = data.type === 'expense' ? useGame.getState().autoComplete(isExpenseQuest) : null;
  return { row, prev: again ? { ...again } : null, bill: bill?.name ?? null, cleared };
}
