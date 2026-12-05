import { wealthMonth } from '@/lib/bills';
import { money } from '@/lib/format';
import { moneyRules } from '@/lib/ledger';
import { dayKey } from '@/lib/progress';
import { billsOf, useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';

/**
 * This month's money as Wealth shows it, shared with the daily report and chat. Left to spend is the
 * full salary every month (see wealthMonth); the saving goal is a target, not a deduction.
 * Null until there is a plan.
 */
export function useMonthMoney() {
  const plan = useGame((s) => s.plan);
  const profile = useGame((s) => s.profile);
  const table = useLogs((s) => s.transactions);
  const setup = useGame((s) => s.moneySetup);
  if (!plan || !profile) return null;

  const today = dayKey();
  const txns = visible(table);
  const rules = moneyRules(setup, profile.monthlyIncome, plan.money);
  const view = wealthMonth(txns, billsOf(setup, today.slice(0, 7)), profile.monthlyIncome, rules.addIncome, today);
  return {
    ...view,
    txns,
    rules,
    saveThisMonth: rules.saveTarget,
    /** What counts as income for the spending check: the salary, plus logged income when the user counts it. */
    incomeThisMonth: view.budget,
    fmt: money(profile.currency),
    currency: profile.currency,
  };
}

/** The same month read straight from the stores, outside React (chat's context and its labels). */
export function wealthNow() {
  const { plan, profile, moneySetup } = useGame.getState();
  if (!plan || !profile) return null;
  const today = dayKey();
  const rules = moneyRules(moneySetup, profile.monthlyIncome, plan.money);
  const view = wealthMonth(visible(useLogs.getState().transactions), billsOf(moneySetup, today.slice(0, 7)), profile.monthlyIncome, rules.addIncome, today);
  return { ...view, fmt: money(profile.currency) };
}
