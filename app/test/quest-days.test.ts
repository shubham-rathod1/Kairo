// Run with `pnpm test` (node --test). Covers custom repeat days, quest pictures in edits, and alerts.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EVERY_DAY, WEEKDAYS, WEEKENDS, dayIndex, daysLabel, isEveryDay, onDay, toggleDay } from '../src/lib/quest-days.ts';
import { lookIn, remapEdits, resolveQuests, type EditableQuest, type EditState } from '../src/lib/quest-edits.ts';
import { planQuestAlarms } from '../src/lib/quest-alarms.ts';
import { questsForToday } from '../src/lib/quests.ts';

// 2026-11-30 is a Monday, 2026-12-05 a Saturday.
const mon = new Date(2026, 10, 30, 9);
const sat = new Date(2026, 11, 5, 9);
const keys = { day: '2026-11-30', week: 'w2026-11-30' };

describe('day mask', () => {
  it('numbers Monday 0 to Sunday 6', () => {
    assert.equal(dayIndex(mon), 0);
    assert.equal(dayIndex(sat), 5);
    assert.equal(dayIndex(new Date(2026, 11, 6)), 6);
  });

  it('tests one bit per day, and no mask means every day', () => {
    assert.equal(onDay(WEEKDAYS, mon), true);
    assert.equal(onDay(WEEKDAYS, sat), false);
    assert.equal(onDay(WEEKENDS, sat), true);
    assert.equal(onDay(undefined, sat), true);
    assert.equal(onDay(0, sat), true);
  });

  it('never toggles the last day off', () => {
    assert.equal(toggleDay(0b1, 0), 0b1);
    assert.equal(toggleDay(WEEKDAYS, 5), 0b0111111);
    assert.equal(toggleDay(WEEKDAYS, 0), 0b0011110);
  });

  it('names common masks and lists the rest', () => {
    assert.equal(daysLabel(EVERY_DAY), 'Every day');
    assert.equal(daysLabel(WEEKDAYS), 'Weekdays');
    assert.equal(daysLabel(WEEKENDS), 'Weekends');
    assert.equal(daysLabel(0b0010101), 'Mon, Wed, Fri');
    assert.equal(isEveryDay(undefined), true);
  });
});

describe('custom days on the list', () => {
  const quests = [
    { id: 'x1', title: 'Gym', stat: 'strength' as const, cadence: 'daily' as const, xp: 10, days: WEEKDAYS },
    { id: 'x2', title: 'Long walk', stat: 'vitality' as const, cadence: 'daily' as const, xp: 10, days: WEEKENDS },
    { id: 'x3', title: 'Review money', stat: 'wealth' as const, cadence: 'weekly' as const, xp: 30 },
  ];
  const ctx = (today: Date, done: string[] = []) => ({ workoutsBeforeToday: 0, workedOutToday: false, isDone: (q: { id: string }) => done.includes(q.id), today });

  it('hides a quest on its days off', () => {
    assert.deepEqual(questsForToday(quests, null, ctx(mon)).map((q) => q.id), ['x1', 'x3']);
    assert.deepEqual(questsForToday(quests, null, ctx(sat)).map((q) => q.id), ['x2', 'x3']);
  });

  it('keeps a quest already done today, so its XP never vanishes', () => {
    assert.deepEqual(questsForToday(quests, null, ctx(sat, ['x1'])).map((q) => q.id), ['x1', 'x2', 'x3']);
  });
});

describe('quest look', () => {
  const plan: EditableQuest[] = [{ id: 'q0', title: 'Read 10 pages', stat: 'intellect', cadence: 'daily', xp: 10 }];
  const extra: EditableQuest[] = [{ id: 'xa', title: 'Stretch', stat: 'vitality', cadence: 'daily', xp: 10 }];
  const state: EditState = { quests: [...plan, ...extra], extraQuests: extra, questEdits: { renamed: {}, hidden: {} }, periodEdits: {} };

  it('keeps a plan quest’s picture and days in edits, applied when resolving', () => {
    const r = lookIn(state, 'q0', { image: 'books', days: WEEKDAYS }, keys)!;
    assert.deepEqual(r.questEdits.meta, { q0: { image: 'books', days: WEEKDAYS, base: 'Read 10 pages' } });
    const q = resolveQuests(plan, r.extraQuests, r.questEdits)[0]!;
    assert.equal(q.image, 'books');
    assert.equal(q.days, WEEKDAYS);
  });

  it('keeps an added quest’s look on the quest, and clears it with an empty look', () => {
    const r = lookIn(state, 'xa', { image: 'icon:water' }, keys)!;
    assert.equal(r.extraQuests[0]!.image, 'icon:water');
    const cleared = lookIn({ ...state, extraQuests: r.extraQuests, quests: [...plan, ...r.extraQuests] }, 'xa', {}, keys)!;
    assert.equal('image' in cleared.extraQuests[0]!, false);
  });

  it('follows the plan title through Edit my plan', () => {
    const r = lookIn(state, 'q0', { image: 'books' }, keys)!;
    const next: EditableQuest[] = [
      { id: 'q0', title: 'Walk 8k steps', stat: 'vitality', cadence: 'daily', xp: 10 },
      { id: 'q1', title: 'Read 10 pages', stat: 'intellect', cadence: 'daily', xp: 10 },
    ];
    assert.deepEqual(remapEdits(r.questEdits, next, () => false).meta, { q1: { image: 'books', base: 'Read 10 pages' } });
  });
});

describe('quest alerts', () => {
  const q = [{ id: 'x1', title: 'Gym', xp: 10, cadence: 'daily' as const, days: WEEKENDS }];
  it('rings only on the quest’s days, and not at all with No alert', () => {
    const planned = planQuestAlarms({ x1: { on: true, minutes: 18 * 60, lead: 30 } }, q, () => false, mon, 7);
    assert.deepEqual(planned.map((p) => p.date.getDay()), [6, 0]);
    assert.equal(planned[0]!.date.getHours() * 60 + planned[0]!.date.getMinutes(), 17 * 60 + 30);
    assert.equal(planned[0]!.title, 'In 30 min: Gym');
    assert.equal(planQuestAlarms({ x1: { on: true, minutes: 18 * 60, lead: 0, alert: false } }, q, () => false, mon, 7).length, 0);
  });

  it('says 1 hr for an hour-early alert', () => {
    const planned = planQuestAlarms({ x1: { on: true, minutes: 18 * 60, lead: 60 } }, q, () => false, mon, 7);
    assert.equal(planned[0]!.title, 'In 1 hr: Gym');
  });
});

describe('quest order', () => {
  const qs = [{ id: 'q0' }, { id: 'q1' }, { id: 'xa' }, { id: 'xb' }];
  it('puts dragged ids first in their order, the rest after as they were', async () => {
    const { applyOrder, mergeOrder } = await import('../src/lib/quest-edits.ts');
    assert.deepEqual(applyOrder(qs, ['xb', 'q0']).map((q) => q.id), ['xb', 'q0', 'q1', 'xa']);
    assert.deepEqual(applyOrder(qs, undefined).map((q) => q.id), ['q0', 'q1', 'xa', 'xb']);
    assert.deepEqual(mergeOrder(['w1', 'q0', 'q1'], ['q1', 'q0']), ['q1', 'q0', 'w1']);
  });

  it('drops plan positions from the order after Edit my plan, keeps the user’s own quests', () => {
    const next = remapEdits({ renamed: {}, hidden: {}, order: ['xa', 'q0', 'xb'] }, [], () => false);
    assert.deepEqual(next.order, ['xa', 'xb']);
  });
});
