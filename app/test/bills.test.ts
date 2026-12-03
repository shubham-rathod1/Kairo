// Run with `pnpm test` (node --test). Fixed bills: due days, states, totals, reminders and matching a logged expense.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { addMonths, billMonth, dueDayIn, legacyBill, matchBill, planBillAlerts, stateLabel, type Bill } from '../src/lib/bills.ts';

const bill = (p: Partial<Bill> & Pick<Bill, 'id' | 'name' | 'amount' | 'day'>): Bill => ({ category: 'Bills', remind: 1, remindAt: 9 * 60, from: '2026-01', ...p });
const rent = bill({ id: 'rent', name: 'Rent', amount: 20000, day: 10, category: 'Housing' });
const emi = bill({ id: 'emi', name: 'Bike EMI', amount: 4500, day: 5, category: 'Loan / EMI', until: '2026-12' });
const net = bill({ id: 'net', name: 'Mobile and Wi-Fi', amount: 1199, day: 8 });
const power = bill({ id: 'power', name: 'Electricity', amount: 1800, day: 31, varies: true, remind: null });

describe('due days', () => {
  it('moves a day past the month end to the last day; 0 is always the last day', () => {
    assert.equal(dueDayIn(power, '2026-02'), 28);
    assert.equal(dueDayIn(power, '2028-02'), 29);
    assert.equal(dueDayIn(power, '2026-12'), 31);
    assert.equal(dueDayIn({ day: 0 }, '2026-11'), 30);
  });
  it('steps months across a year', () => {
    assert.equal(addMonths('2026-12', 1), '2027-01');
    assert.equal(addMonths('2026-01', -1), '2025-12');
  });
});

describe('billMonth', () => {
  const pay = (id: string, amount: number, month = '2026-12') => ({ id: `t-${id}`, type: 'expense' as const, amount, billId: id, billMonth: month });

  it('ranks late, due soon, later, then paid, and totals what is paid and still to pay', () => {
    const v = billMonth([rent, emi, net, power], [pay('emi', 4500)], '2026-12-09');
    assert.deepEqual(v.rows.map((r) => [r.bill.id, r.state]), [['net', 'late'], ['rent', 'soon'], ['power', 'later'], ['emi', 'paid']]);
    assert.equal(v.paid, 4500);
    assert.equal(v.toPay, 20000 + 1199 + 1800);
    assert.equal(v.total, v.paid + v.toPay);
    assert.equal(stateLabel(v.rows[0]!), '1 day late');
    assert.equal(stateLabel(v.rows[1]!), 'Due tomorrow');
  });

  it('counts the amount actually paid for a bill that varies', () => {
    const v = billMonth([power], [pay('power', 2310)], '2026-12-31');
    assert.equal(v.paid, 2310);
    assert.equal(v.toPay, 0);
  });

  it('starts each month unpaid: last month payment does not count', () => {
    const v = billMonth([rent], [pay('rent', 20000, '2026-11')], '2026-12-01');
    assert.equal(v.paidCount, 0);
    assert.equal(v.rows[0]!.state, 'later');
  });

  it('leaves out an EMI after its last month and a bill before its first', () => {
    assert.equal(billMonth([emi], [], '2027-01-03').count, 0);
    assert.equal(billMonth([{ ...rent, from: '2027-01' }], [], '2026-12-03').count, 0);
  });

  it('ignores an income row or a deleted bill id', () => {
    const v = billMonth([rent], [{ id: 'x', type: 'income', amount: 20000, billId: 'rent', billMonth: '2026-12' }], '2026-12-03');
    assert.equal(v.paidCount, 0);
  });
});

describe('planBillAlerts', () => {
  const fmt = (n: number) => `₹${n}`;
  it('reminds the day before at its time, and once the day after if still unpaid', () => {
    const now = new Date(2026, 11, 3, 12, 0);
    const out = planBillAlerts([rent], () => false, now, fmt, 20);
    const dec = out.filter((a) => a.month === '2026-12');
    assert.deepEqual(dec.map((a) => [a.date.getDate(), a.date.getHours(), a.late]), [[9, 9, false], [11, 9, true]]);
    assert.match(dec[0]!.title, /Rent is due tomorrow/);
  });
  it('sends nothing for a paid month or a bill with no reminder', () => {
    const now = new Date(2026, 11, 3, 12, 0);
    assert.equal(planBillAlerts([rent], (_id, m) => m === '2026-12', now, fmt, 20).filter((a) => a.month === '2026-12').length, 0);
    assert.equal(planBillAlerts([power], () => false, now, fmt).length, 0);
  });
  it('never plans in the past', () => {
    const now = new Date(2026, 11, 9, 10, 0);
    const out = planBillAlerts([rent], () => false, now, fmt, 5);
    assert.ok(out.every((a) => a.date.getTime() > now.getTime()));
    assert.deepEqual(out.map((a) => a.date.getDate()), [11]);
  });
});

describe('matchBill', () => {
  it('matches every word of the bill name in the note', () => {
    assert.equal(matchBill([rent, emi], 'Paid rent', 'Housing', 20000)?.id, 'rent');
    assert.equal(matchBill([rent, emi], 'bike emi december', 'Other', 4000)?.id, 'emi');
    assert.equal(matchBill([rent, emi], 'Lunch', 'Food', 450), null);
  });
  it('falls back to one unpaid bill in the same category with the same amount', () => {
    assert.equal(matchBill([net], undefined, 'Bills', 1199)?.id, 'net');
    assert.equal(matchBill([net], undefined, 'Bills', 600), null);
  });
  it('does not guess between two bills', () => {
    const rent2 = { ...rent, id: 'rent2', name: 'Rent' };
    assert.equal(matchBill([rent, rent2], 'rent', 'Housing', 1), null);
  });
});

describe('legacyBill', () => {
  it('turns an old fixed-bills total into one bill due on the 1st', () => {
    assert.deepEqual(legacyBill(12000, '2026-12'), { id: 'b-legacy', name: 'Fixed bills', amount: 12000, category: 'Bills', day: 1, remind: null, remindAt: 540, from: '2026-12' });
    assert.equal(legacyBill(0, '2026-12'), null);
  });
});
