// Run with `pnpm test` (node --test). Covers the week and month report maths.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { lastDays, monthToDate, periodReport, type PeriodInput } from '../src/lib/period-report.ts';

const days = lastDays('2026-11-28', 7);
const base: PeriodInput = {
  days,
  quests: [
    { id: 'q0', xp: 10 },
    { id: 'q1', xp: 25 },
  ],
  done: { '2026-11-26': ['q0', 'q1'], '2026-11-27': ['q0'], '2026-11-10': ['q1'] },
  activeDays: ['2026-11-24', '2026-11-26', '2026-11-27', '2026-11-28'],
  workouts: [{ day: '2026-11-26' }, { day: '2026-11-28' }, { day: '2026-11-01' }],
  trainingPerWeek: 4,
  meals: [
    { day: '2026-11-27', proteinG: 60, calories: 900 },
    { day: '2026-11-27', proteinG: 60, calories: 900 },
    { day: '2026-11-28', proteinG: 80, calories: 1500 },
  ],
  proteinTarget: 115,
  txns: [
    { day: '2026-11-27', type: 'expense', amount: 300, category: 'Food' },
    { day: '2026-11-28', type: 'expense', amount: 700, category: 'Fun' },
    { day: '2026-11-28', type: 'expense', amount: 200, category: 'Food' },
    { day: '2026-11-28', type: 'income', amount: 5000, category: 'Salary' },
    { day: '2026-11-02', type: 'expense', amount: 999, category: 'Rent' },
  ],
  budget: 3500,
  journal: [
    { day: '2026-11-28', mood: 4 },
    { day: '2026-11-25', mood: 2 },
    { day: '2026-11-26', mood: null },
  ],
};

describe('period report', () => {
  it('builds the day keys', () => {
    assert.deepEqual(days, ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28']);
    assert.equal(monthToDate('2026-11-03').length, 3);
    assert.deepEqual(lastDays('2026-03-01', 2), ['2026-02-28', '2026-03-01']);
  });

  it('counts XP and quests per day inside the period only', () => {
    const r = periodReport(base);
    assert.equal(r.totalXp, 45);
    assert.equal(r.questsCleared, 3);
    assert.deepEqual(r.bestDay, { day: '2026-11-26', xp: 35 });
    assert.equal(r.perDay.length, 7);
  });

  it('finds the longest run of active days', () => {
    assert.equal(periodReport(base).bestStreak, 3);
    assert.equal(periodReport(base).activeDays, 4);
  });

  it('compares workouts with the weekly target', () => {
    const r = periodReport(base);
    assert.equal(r.workouts, 2);
    assert.equal(r.workoutTarget, 4);
  });

  it('averages protein over days with meals and counts days on target', () => {
    const r = periodReport(base);
    assert.equal(r.avgProtein, 100);
    assert.equal(r.proteinDaysHit, 1);
    assert.equal(r.avgCalories, 1650);
  });

  it('adds up spending by category, without income or other months', () => {
    const r = periodReport(base);
    assert.equal(r.spent, 1200);
    assert.deepEqual(r.byCategory, [
      { name: 'Fun', total: 700 },
      { name: 'Food', total: 500 },
    ]);
  });

  it('follows the mood trend, oldest first', () => {
    const r = periodReport(base);
    assert.deepEqual(r.mood.map((m) => m.mood), [2, 4]);
    assert.equal(r.avgMood, 3);
  });

  it('is calm on an empty period', () => {
    const r = periodReport({ ...base, done: {}, activeDays: [], workouts: [], meals: [], txns: [], journal: [] });
    assert.equal(r.bestDay, null);
    assert.equal(r.avgProtein, null);
    assert.equal(r.avgMood, null);
    assert.equal(r.bestStreak, 0);
  });
});
