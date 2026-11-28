import { money, monthKey } from '@/lib/format';
import { monthShare, monthSummary, startDay } from '@/lib/ledger';
import { dayKey } from '@/lib/progress';
import { useAuth } from '@/store/auth';
import { useGame } from '@/store/game';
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
  const accountCreatedAt = useAuth((s) => s.user?.createdAt);
  if (!plan || !profile) return null;

  const month = monthKey(dayKey());
  const txns = visible(table);
  const firstTxnDay = txns.length ? txns.reduce((d, t) => (t.day < d ? t.day : d), txns[0]!.day) : null;
  const start = startDay([planCreatedAt ? dayKey(new Date(planCreatedAt)) : null, accountCreatedAt ? dayKey(new Date(accountCreatedAt)) : null, firstTxnDay], dayKey());
  const share = monthShare(month, start);
  const summary = monthSummary(txns, month, profile.monthlyIncome, plan.money.monthlySaveTarget, share);
  const now = new Date();
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
  return {
    ...summary,
    txns,
    month,
    share,
    daysLeft,
    saveThisMonth: Math.round(plan.money.monthlySaveTarget * share),
    /** Safe to spend per day, once the month has 3 expenses to go on; null before that. */
    dailyLimit: summary.expenses >= 3 ? Math.max(0, summary.left) / Math.max(1, daysLeft) : null,
    fmt: money(profile.currency),
    currency: profile.currency,
  };
}
