import { money, monthKey } from '@/lib/format';
import { billMonth } from '@/lib/bills';
import { moneyRules, monthShare, monthSummary, startDay } from '@/lib/ledger';
import { dayKey } from '@/lib/progress';
import { useAuth } from '@/store/auth';
import { billsOf, useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';

/**
 * This month's money as Wealth shows it, shared with the daily report: the month the user joined only
 * counts the days they were here for (see monthShare); every month after is a full one.
 * Null until there is a plan.
 */
export function useMonthMoney() {
  const plan = useGame((s) => s.plan);
  const profile = useGame((s) => s.profile);
  const table = useLogs((s) => s.transactions);
  const planCreatedAt = useGame((s) => s.planCreatedAt);
  const setup = useGame((s) => s.moneySetup);
  const accountCreatedAt = useAuth((s) => s.user?.createdAt);
  if (!plan || !profile) return null;

  const month = monthKey(dayKey());
  const txns = visible(table);
  const firstTxnDay = txns.length ? txns.reduce((d, t) => (t.day < d ? t.day : d), txns[0]!.day) : null;
  const start = startDay([planCreatedAt ? dayKey(new Date(planCreatedAt)) : null, accountCreatedAt ? dayKey(new Date(accountCreatedAt)) : null, firstTxnDay], dayKey());
  const share = monthShare(month, start);
  const rules = moneyRules(setup, profile.monthlyIncome, plan.money);
  // Left to spend starts each month at the full salary. Fixed bills come off when ticked paid (each
  // payment is a logged expense), and saving is a goal the spending check measures, not a deduction.
  const summary = monthSummary(txns, month, profile.monthlyIncome, 0, share, { addIncome: rules.addIncome });
  const bills = billMonth(billsOf(setup, month), summary.inMonth, dayKey());
  const daily = summary.inMonth.filter((t) => t.type === 'expense' && !t.billId).reduce((n, t) => n + t.amount, 0);
  const now = new Date();
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
  return {
    ...summary,
    txns,
    month,
    share,
    daysLeft,
    rules,
    bills,
    /** Daily spending this month: every expense that is not a bill payment. */
    daily,
    /** What is left once the bills still to pay this month are paid. */
    free: summary.left - bills.toPay,
    saveThisMonth: Math.round(rules.saveTarget * share),
    /** What counts as income for the spending check: planned income, plus logged income when the user counts it. */
    incomeThisMonth: Math.round(profile.monthlyIncome * share) + (rules.addIncome ? summary.extraIncome : 0),
    /** Safe to spend per day after the bills still to pay, once the month has 3 expenses to go on; null before that. */
    dailyLimit: summary.expenses >= 3 ? Math.max(0, summary.left - bills.toPay) / Math.max(1, daysLeft) : null,
    fmt: money(profile.currency),
    currency: profile.currency,
  };
}
