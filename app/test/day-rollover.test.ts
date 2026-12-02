// Run with `pnpm test` (node --test). A new day (or week) starts clean: ticks are stored per day or week key,
// so yesterday's done list never counts for today, and repeat days follow the phone's own calendar.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dayKey, weekKey } from '../src/lib/progress.ts';
import { WEEKDAYS, onDay } from '../src/lib/quest-days.ts';
import { moneyRules, monthSummary } from '../src/lib/ledger.ts';

type Q = { id: string; cadence: 'daily' | 'weekly' };
// The same rule the game store uses: a daily quest is done for today's key, a weekly one for this week's.
const periodKey = (q: Q, now: Date) => (q.cadence === 'weekly' ? weekKey(now) : dayKey(now));
const isDone = (done: Record<string, string[]>, q: Q, now: Date) => (done[periodKey(q, now)] ?? []).includes(q.id);

describe('day keys', () => {
  it('turn over at local midnight, not UTC', () => {
    assert.equal(dayKey(new Date(2026, 11, 1, 23, 59, 59)), '2026-12-01');
    assert.equal(dayKey(new Date(2026, 11, 2, 0, 0, 0)), '2026-12-02');
    assert.equal(dayKey(new Date(2026, 11, 2, 8, 0)), '2026-12-02');
  });

  it('roll the month and year over', () => {
    assert.equal(dayKey(new Date(2026, 10, 30, 23, 59)), '2026-11-30');
    assert.equal(dayKey(new Date(2026, 11, 1, 0, 1)), '2026-12-01');
    assert.equal(dayKey(new Date(2027, 0, 1, 0, 0)), '2027-01-01');
  });

  it('start a new week on Monday', () => {
    // 2026-12-06 is a Sunday, 2026-12-07 a Monday.
    assert.equal(weekKey(new Date(2026, 11, 6, 23, 59)), 'w2026-11-30');
    assert.equal(weekKey(new Date(2026, 11, 7, 0, 0)), 'w2026-12-07');
  });
});

describe('a new day', () => {
  const daily: Q = { id: 'water', cadence: 'daily' };
  const weekly: Q = { id: 'review', cadence: 'weekly' };
  const tue = new Date(2026, 11, 1, 21, 0);
  const done = { [dayKey(tue)]: ['water'], [weekKey(tue)]: ['review'] };

  it('shows yesterday’s daily quests as not done at 8 AM', () => {
    const wedMorning = new Date(2026, 11, 2, 8, 0);
    assert.equal(isDone(done, daily, tue), true);
    assert.equal(isDone(done, daily, wedMorning), false);
  });

  it('keeps a weekly quest done for the rest of its week, then clears it on Monday', () => {
    assert.equal(isDone(done, weekly, new Date(2026, 11, 6, 22, 0)), true);
    assert.equal(isDone(done, weekly, new Date(2026, 11, 7, 6, 0)), false);
  });

  it('shows a weekdays-only quest from Monday to Friday', () => {
    assert.equal(onDay(WEEKDAYS, new Date(2026, 11, 4, 23, 59)), true); // Friday night
    assert.equal(onDay(WEEKDAYS, new Date(2026, 11, 5, 0, 0)), false); // Saturday
    assert.equal(onDay(WEEKDAYS, new Date(2026, 11, 7, 0, 0)), true); // Monday
  });
});

describe('budget setup', () => {
  const plan = { saveTargetPct: 20, monthlySaveTarget: 8000 };
  const txns = [
    { type: 'expense' as const, amount: 3000, category: 'Food', day: '2026-12-01' },
    { type: 'income' as const, amount: 2000, category: 'Bonus', day: '2026-12-01' },
  ];

  it('uses the plan when nothing is set up, as before', () => {
    const r = moneyRules(null, 40000, plan);
    assert.deepEqual([r.saveTarget, r.bills, r.addIncome, r.custom], [8000, 0, true, false]);
    assert.equal(monthSummary(txns, '2026-12', 40000, r.saveTarget, 1, r).budget, 40000 - 8000 + 2000);
  });

  it('takes a % of income, fixed bills and leaves logged income out when asked', () => {
    const r = moneyRules({ saveMode: 'pct', save: 25, bills: 12000, addIncome: false, at: 1 }, 40000, plan);
    assert.equal(r.saveTarget, 10000);
    const s = monthSummary(txns, '2026-12', 40000, r.saveTarget, 1, r);
    assert.equal(s.budget, 40000 - 10000 - 12000);
    assert.equal(s.left, 18000 - 3000);
  });

  it('takes a fixed saving amount and shows its share of income', () => {
    const r = moneyRules({ saveMode: 'amount', save: 5000, bills: 0, addIncome: true, at: 1 }, 40000, plan);
    assert.deepEqual([r.saveTarget, r.savePct], [5000, 13]);
  });

  it('pro-rates saving and bills in the month the user joined', () => {
    const r = moneyRules({ saveMode: 'amount', save: 6000, bills: 9000, addIncome: true, at: 1 }, 30000, plan);
    assert.equal(monthSummary([], '2026-12', 30000, r.saveTarget, 0.5, r).budget, 7500);
  });
});
