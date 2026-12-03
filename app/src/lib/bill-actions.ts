import { router } from 'expo-router';

import { billMonth, matchBill, type Bill } from '@/lib/bills';
import { money } from '@/lib/format';
import { dayKey } from '@/lib/progress';
import { isExpenseQuest } from '@/lib/quests';
import { billsOf, useGame } from '@/store/game';
import { useLogs, visible, type Txn } from '@/store/logs';
import { toastSaved } from '@/store/toast';

/** This month's bills as Wealth shows them, read straight from the stores (for notification actions and chat). */
export function currentBills() {
  const today = dayKey();
  const month = today.slice(0, 7);
  const txns = visible(useLogs.getState().transactions).filter((t) => t.day.slice(0, 7) === month || t.billMonth === month);
  return billMonth(billsOf(useGame.getState().moneySetup, month), txns, today);
}

/**
 * Mark a bill paid for this month: logs one expense with the bill's id, so Left to spend drops by
 * exactly that amount. A bill whose amount changes opens the logger to enter the real amount instead.
 * Returns false when it was already paid or no longer exists.
 */
export function payBill(billId: string, opts: { amount?: number; askIfVaries?: boolean } = {}): boolean {
  const view = currentBills();
  const row = view.rows.find((r) => r.bill.id === billId);
  if (!row || row.payment) return false;
  const bill = row.bill;
  if (bill.varies && opts.askIfVaries !== false && opts.amount == null) {
    router.push({ pathname: '/log-money', params: { billId: bill.id } });
    return true;
  }
  const amount = opts.amount ?? bill.amount;
  useLogs.getState().add('transactions', billPayment(bill, amount, view.month));
  const fmt = money(useGame.getState().profile?.currency ?? 'INR');
  toastSaved(`${bill.name} paid · ${fmt.format(amount)} off Left to spend`, useGame.getState().autoComplete(isExpenseQuest));
  return true;
}

/** Undo this month's payment of a bill: its expense is deleted and the amount goes back to Left to spend. */
export function unpayBill(billId: string) {
  const row = currentBills().rows.find((r) => r.bill.id === billId);
  if (row?.payment) useLogs.getState().remove('transactions', row.payment.id);
}

/** The logged expense for paying a bill. */
export function billPayment(bill: Bill, amount: number, month: string): Omit<Txn, 'id' | 'day' | 'at'> {
  return { type: 'expense', amount, category: bill.category, note: bill.name, billId: bill.id, billMonth: month };
}

/**
 * When an expense the user logs (in the logger or by chat) is really an unpaid bill ("Rent", "Paid rent"),
 * the bill's id and month to attach, so it ticks the bill instead of counting twice.
 */
export function billFor(note: string | undefined, category: string, amount: number): { billId: string; billMonth: string; name: string } | null {
  const view = currentBills();
  const unpaid = view.rows.filter((r) => !r.payment).map((r) => r.bill);
  const b = matchBill(unpaid, note, category, amount);
  return b ? { billId: b.id, billMonth: view.month, name: b.name } : null;
}
