// Run with `pnpm test` (node --test). What Kairo chat is told about today and this month.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { wealthMonth, type Bill } from '../src/lib/bills.ts';
import { groupMeals, groupMoney, timesLabel, wealthForChat } from '../src/lib/day-summary.ts';

describe('day summary for chat', () => {
  it('groups repeat meals with a count and totals', () => {
    assert.deepEqual(
      groupMeals([
        { name: 'Coffee', proteinG: 3, calories: 90 },
        { name: 'Poha', proteinG: 5, calories: 270 },
        { name: ' coffee ', proteinG: 3, calories: 90 },
      ]),
      [
        { name: 'Coffee', times: 2, proteinG: 6, calories: 180 },
        { name: 'Poha', times: 1, proteinG: 5, calories: 270 },
      ],
    );
  });
  it('groups money by what it was and the amount', () => {
    assert.deepEqual(
      groupMoney([
        { type: 'expense', amount: 50, category: 'Food', note: 'Coffee' },
        { type: 'expense', amount: 50, category: 'Food', note: 'coffee' },
        { type: 'expense', amount: 80, category: 'Food', note: 'Coffee' },
        { type: 'expense', amount: 120, category: 'Transport' },
      ]),
      [
        { type: 'expense', name: 'Coffee', times: 2, amount: 50 },
        { type: 'expense', name: 'Coffee', times: 1, amount: 80 },
        { type: 'expense', name: 'Transport', times: 1, amount: 120 },
      ],
    );
  });
  it('counts a "Coffee ×2" row as two, meals and money', () => {
    assert.deepEqual(groupMeals([{ name: 'Coffee', proteinG: 6, calories: 180, qty: 2 }, { name: 'coffee', proteinG: 3, calories: 90 }]), [{ name: 'Coffee', times: 3, proteinG: 9, calories: 270 }]);
    assert.deepEqual(
      groupMoney([
        { type: 'expense', amount: 100, category: 'Food', note: 'Coffee', qty: 2 },
        { type: 'expense', amount: 50, category: 'Food', note: 'Coffee' },
      ]),
      [{ type: 'expense', name: 'Coffee', times: 3, amount: 50 }],
    );
  });
  it('gives chat the same Left to spend as the Wealth tab, an expense logged by chat included', () => {
    const rent: Bill = { id: 'rent', name: 'Rent', amount: 15000, category: 'Housing', day: 5, remind: null, remindAt: 540, from: '2026-01' };
    const txns = [
      { id: 'a', day: '2026-12-02', type: 'expense' as const, amount: 1000 },
      // What applyActions logs for "I spent 250 on lunch".
      { id: 'b', day: '2026-12-04', type: 'expense' as const, amount: 250, category: 'Food', note: 'Lunch' },
    ];
    const view = wealthMonth(txns, [rent], 50000, true, '2026-12-04');
    assert.deepEqual(wealthForChat(view), {
      leftToSpend: 48750,
      budget: 50000,
      spentThisMonth: 1250,
      billsToPay: 15000,
      freeAfterBills: 33750,
      safePerDay: null,
      daysLeft: 28,
      unpaidBills: [{ name: 'Rent', amount: 15000, dueDay: 5 }],
      paidBills: [],
    });
  });
  it('says which time today it is', () => {
    assert.equal(timesLabel(1), '');
    assert.equal(timesLabel(2), ' (2nd today)');
    assert.equal(timesLabel(3), ' (3rd today)');
    assert.equal(timesLabel(11), ' (11th today)');
  });
});
