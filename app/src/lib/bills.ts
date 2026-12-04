/**
 * Fixed monthly bills (rent, EMI, SIP, subscriptions): the user ticks each one when paid, and the tick
 * logs an expense with the bill's id and month, so "left to spend" drops by exactly that amount.
 * Pure and import-free so it runs under `node --test` (see test/bills.test.ts).
 */

export type Bill = {
  id: string;
  name: string;
  amount: number;
  category: string;
  /** Day of the month it is due, 1-31. 0 means the last day. Days past a short month's end move to its last day. */
  day: number;
  /** The amount changes each month (electricity): the tick asks for the real amount. */
  varies?: boolean;
  /** Days before the due day to remind (0 = on the day). Null: no reminder. */
  remind: number | null;
  /** Reminder time, minutes after midnight. */
  remindAt: number;
  /** First month it counts (YYYY-MM). */
  from: string;
  /** Last month it counts, for an EMI that ends (YYYY-MM). */
  until?: string;
};

/** The part of a logged transaction this file needs. `billId` + `billMonth` mark a bill payment. */
export type BillTxn = { id: string; type: 'expense' | 'income'; amount: number; billId?: string; billMonth?: string };

export type BillState = 'paid' | 'late' | 'today' | 'soon' | 'later';
export type BillRowView = {
  bill: Bill;
  /** Due day in this month (1-31). */
  due: number;
  /** Whole days from today to the due day; negative when late. */
  daysLeft: number;
  state: BillState;
  /** The payment logged for this month, if any. */
  payment: BillTxn | null;
  /** What it costs this month: the paid amount once paid, else the bill's amount. */
  amount: number;
};

export const BILL_CATEGORIES = ['Housing', 'Loan / EMI', 'Bills', 'Subscription', 'Saving / SIP', 'Insurance', 'Other'] as const;
export const REMIND_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: 'No reminder' },
  { value: 0, label: 'On the day' },
  { value: 1, label: '1 day before' },
  { value: 3, label: '3 days before' },
];
/** Days left at or under this read as "due soon". */
const SOON = 3;

export const newBillId = () => `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(y, m, 0).getDate();
}

/** The month after (or before, with a negative step) a YYYY-MM key. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** The bill's due day in a given month: the 31st in a 30-day month is the 30th; 0 is the last day. */
export function dueDayIn(bill: Pick<Bill, 'day'>, month: string): number {
  const last = daysInMonth(month);
  return bill.day <= 0 ? last : Math.min(bill.day, last);
}

export const activeIn = (bill: Bill, month: string) => bill.from <= month && (!bill.until || bill.until >= month);

/** "1st", "22nd". */
export function ordinal(n: number): string {
  const t = n % 100;
  const s = t >= 11 && t <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return `${n}${s}`;
}

/** "Every month on the 10th" / "on the last day". */
export const dueText = (bill: Pick<Bill, 'day'>) => (bill.day <= 0 ? 'Last day of the month' : `Every month on the ${ordinal(bill.day)}`);

/** This month's bills with their state, most urgent first: late, today, soon, later, then paid by due day. */
export function billMonth(bills: Bill[], txns: BillTxn[], today: string) {
  const month = today.slice(0, 7);
  const dayNum = Number(today.slice(8, 10));
  const paidBy = new Map<string, BillTxn>();
  for (const t of txns) if (t.billId && t.billMonth === month && t.type === 'expense' && !paidBy.has(t.billId)) paidBy.set(t.billId, t);
  const rows: BillRowView[] = bills
    .filter((b) => activeIn(b, month))
    .map((bill) => {
      const due = dueDayIn(bill, month);
      const payment = paidBy.get(bill.id) ?? null;
      const daysLeft = due - dayNum;
      const state: BillState = payment ? 'paid' : daysLeft < 0 ? 'late' : daysLeft === 0 ? 'today' : daysLeft <= SOON ? 'soon' : 'later';
      return { bill, due, daysLeft, state, payment, amount: payment ? payment.amount : bill.amount };
    });
  const rank: Record<BillState, number> = { late: 0, today: 1, soon: 2, later: 3, paid: 4 };
  rows.sort((a, b) => rank[a.state] - rank[b.state] || a.due - b.due || a.bill.name.localeCompare(b.bill.name));
  const paid = rows.filter((r) => r.payment).reduce((n, r) => n + r.amount, 0);
  const toPay = rows.filter((r) => !r.payment).reduce((n, r) => n + r.amount, 0);
  return { month, rows, total: paid + toPay, paid, toPay, paidCount: rows.filter((r) => r.payment).length, count: rows.length };
}

/** Short label for a row's state: "2 days late", "Due today", "Due tomorrow", "In 3 days", "Due on the 18th", "Paid". */
export function stateLabel(r: Pick<BillRowView, 'state' | 'daysLeft' | 'due'>): string {
  switch (r.state) {
    case 'paid':
      return 'Paid';
    case 'late':
      return r.daysLeft === -1 ? '1 day late' : `${-r.daysLeft} days late`;
    case 'today':
      return 'Due today';
    case 'soon':
      return r.daysLeft === 1 ? 'Due tomorrow' : `In ${r.daysLeft} days`;
    default:
      return `Due on the ${ordinal(r.due)}`;
  }
}

export const remindLabel = (remind: number | null) => (remind == null ? 'No reminder' : REMIND_OPTIONS.find((o) => o.value === remind)?.label ?? `${remind} days before`);

export type PlannedBillAlert = { billId: string; month: string; date: Date; title: string; body: string; late: boolean };

/**
 * Reminders for the next `days` days: `remind` days before each unpaid bill's due day at its time, and
 * one nudge the day after a missed due day. A bill paid for that month gets nothing.
 */
export function planBillAlerts(bills: Bill[], isPaid: (billId: string, month: string) => boolean, now: Date, money: (n: number) => string, days = 40): PlannedBillAlert[] {
  const out: PlannedBillAlert[] = [];
  const end = now.getTime() + days * 86_400_000;
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  for (const month of [addMonths(thisMonth, -1), thisMonth, addMonths(thisMonth, 1), addMonths(thisMonth, 2)]) {
    const [y, m] = month.split('-').map(Number) as [number, number];
    for (const b of bills) {
      if (b.remind == null || !activeIn(b, month) || isPaid(b.id, month)) continue;
      const due = dueDayIn(b, month);
      const amount = `${b.varies ? 'About ' : ''}${money(b.amount)}`;
      const at = (d: number) => new Date(y, m - 1, d, 0, b.remindAt);
      const dueName = new Date(y, m - 1, due).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      const lead = Math.max(0, b.remind);
      const when = lead === 0 ? 'today' : lead === 1 ? 'tomorrow' : `in ${lead} days`;
      const items: [Date, string, string, boolean][] = [
        [at(due - lead), `${b.name} is due ${when}`, `${amount} on ${dueName}. Tap Mark paid once it is done.`, false],
        [at(due + 1), `${b.name} is late`, `${amount} was due on ${dueName}. Pay it today to avoid a late fee.`, true],
      ];
      for (const [date, title, body, late] of items) {
        if (date.getTime() <= now.getTime() + 30_000 || date.getTime() > end) continue;
        out.push({ billId: b.id, month, date, title, body, late });
      }
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * The unpaid bill a logged expense pays, so "Paid rent" in chat or a "Rent" note ticks the Rent bill instead
 * of counting it twice. Matches when every word of the bill's name is in the note; else, when the
 * category is a bill's and only one unpaid bill has it, with the same amount.
 */
export function matchBill(unpaid: Bill[], note: string | undefined, category: string, amount: number): Bill | null {
  const text = ` ${norm(note ?? '')} ${norm(category)} `;
  const byName = unpaid.filter((b) => {
    const words = norm(b.name).split(' ').filter((w) => w.length > 1);
    return words.length > 0 && words.every((w) => text.includes(` ${w} `));
  });
  if (byName.length === 1) return byName[0]!;
  const byCat = unpaid.filter((b) => norm(b.category) === norm(category) && b.amount === amount);
  return byCat.length === 1 ? byCat[0]! : null;
}

/**
 * Older Budget setups held one "fixed bills a month" number taken off the budget up front. That becomes
 * one bill due on the 1st, so it now comes off when ticked, like the others.
 */
export function legacyBill(total: number, month: string): Bill | null {
  if (!(total > 0)) return null;
  return { id: 'b-legacy', name: 'Fixed bills', amount: Math.round(total), category: 'Bills', day: 1, remind: null, remindAt: 9 * 60, from: month };
}

export type MonthTxn = BillTxn & { day: string };

/**
 * Wealth's money for one month. Left to spend starts at the full salary every month, the first month
 * included (salary arrives in full, whatever day the user joined). Every expense comes off it, a ticked
 * bill too, and income logged this month adds to it when `addIncome` is on. The saving goal is only a
 * target: it never changes Left to spend.
 */
export function wealthMonth<T extends MonthTxn>(txns: T[], bills: Bill[], salary: number, addIncome: boolean, today: string) {
  const month = today.slice(0, 7);
  const inMonth = txns.filter((t) => t.day.slice(0, 7) === month);
  const expenses = inMonth.filter((t) => t.type === 'expense');
  const spent = expenses.reduce((n, t) => n + t.amount, 0);
  const extraIncome = inMonth.filter((t) => t.type === 'income').reduce((n, t) => n + t.amount, 0);
  const budget = Math.max(0, Math.round(salary)) + (addIncome ? extraIncome : 0);
  const left = budget - spent;
  // A bill paid in the first days of next month but marked for this one still ticks it.
  const billView = billMonth(bills, txns.filter((t) => t.day.slice(0, 7) === month || t.billMonth === month), today);
  const daily = expenses.filter((t) => !t.billId).reduce((n, t) => n + t.amount, 0);
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  const daysLeft = new Date(y, m, 0).getDate() - d + 1;
  const free = left - billView.toPay;
  return {
    month,
    inMonth,
    spent,
    extraIncome,
    budget,
    left,
    expenses: expenses.length,
    bills: billView,
    daily,
    free,
    daysLeft,
    /** Safe to spend per day after the bills still to pay, once the month has 3 expenses to go on. */
    dailyLimit: expenses.length >= 3 ? Math.max(0, free) / Math.max(1, daysLeft) : null,
  };
}
