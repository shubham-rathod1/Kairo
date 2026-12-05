/**
 * What Kairo chat is told about the user's day and month, worked out on the phone from the same numbers
 * the screens show. Pure and import-free (types only) so it runs under `node --test`.
 */
import type { BillRowView } from './bills';

type MealRow = { name: string; proteinG: number; calories: number; qty?: number };
type MoneyRow = { type: 'expense' | 'income'; amount: number; category: string; note?: string; billId?: string; qty?: number };

/** How many went into a row: "Coffee ×2" is one row with qty 2 (same as qtyOf in lib/repeat). */
const qtyOf = (row: { qty?: number }) => Math.max(1, Math.round(row.qty ?? 1));

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Today's meals grouped by name: "Coffee" twice is one row with times 2 and the totals of both. */
export function groupMeals(meals: MealRow[], max = 25) {
  const out = new Map<string, { name: string; times: number; proteinG: number; calories: number }>();
  for (const m of meals) {
    const k = key(m.name);
    if (!k) continue;
    const row = out.get(k) ?? { name: m.name.trim().slice(0, 60), times: 0, proteinG: 0, calories: 0 };
    row.times += qtyOf(m);
    row.proteinG += m.proteinG;
    row.calories += m.calories;
    out.set(k, row);
  }
  return [...out.values()].slice(0, max).map((r) => ({ ...r, proteinG: Math.round(r.proteinG), calories: Math.round(r.calories) }));
}

/** Today's money grouped by what it was (note, else category) and amount each: two 50 coffees are times 2. */
export function groupMoney(txns: MoneyRow[], max = 25) {
  const out = new Map<string, { type: 'expense' | 'income'; name: string; times: number; amount: number }>();
  for (const t of txns) {
    const name = (t.note?.trim() || t.category).slice(0, 60);
    // A "Coffee ×2" row stores the total: group by the amount each.
    const each = Math.round((t.amount / qtyOf(t)) * 100) / 100;
    const k = `${t.type}|${key(name)}|${each}`;
    const row = out.get(k) ?? { type: t.type, name, times: 0, amount: each };
    row.times += qtyOf(t);
    out.set(k, row);
  }
  return [...out.values()].slice(0, max);
}

type WealthView = {
  left: number;
  budget: number;
  spent: number;
  free: number;
  daysLeft: number;
  dailyLimit: number | null;
  bills: { toPay: number; rows: Pick<BillRowView, 'bill' | 'due' | 'payment' | 'amount'>[] };
};

/** Wealth exactly as the tab shows it, in the shape chat takes. */
export function wealthForChat(v: WealthView) {
  const r = Math.round;
  return {
    leftToSpend: r(v.left),
    budget: r(v.budget),
    spentThisMonth: r(v.spent),
    billsToPay: r(v.bills.toPay),
    freeAfterBills: r(v.free),
    safePerDay: v.dailyLimit === null ? null : r(v.dailyLimit),
    daysLeft: v.daysLeft,
    unpaidBills: v.bills.rows
      .filter((b) => !b.payment)
      .slice(0, 15)
      .map((b) => ({ name: b.bill.name.slice(0, 40), amount: r(b.amount), dueDay: b.due })),
    paidBills: v.bills.rows
      .filter((b) => b.payment)
      .slice(0, 15)
      .map((b) => b.bill.name.slice(0, 40)),
  };
}

/** "Logged Coffee (2nd today)": the count after this one, when it is not the first. */
export function timesLabel(n: number): string {
  if (n <= 1) return '';
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return ` (${n}${s} today)`;
}
