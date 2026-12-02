// Run with `pnpm test` (node --test). Covers which per-quest alarms get scheduled.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { clock, planQuestAlarms } from '../src/lib/quest-alarms.ts';

const quests = [
  { id: 'q0', title: 'Read for 20 minutes', xp: 15, cadence: 'daily' as const },
  { id: 'q1', title: 'Meditate', xp: 15, cadence: 'daily' as const },
];
const now = new Date(2026, 10, 28, 9, 0);
const notDone = () => false;

describe('per-quest alarms', () => {
  it('plans one alarm a day at the chosen time, starting today', () => {
    const p = planQuestAlarms({ q0: { on: true, minutes: 21 * 60, lead: 0 } }, quests, notDone, now, 3);
    assert.equal(p.length, 3);
    assert.equal(p[0]!.date.getHours(), 21);
    assert.equal(p[0]!.date.getDate(), 28);
    assert.equal(p[0]!.title, 'Read for 20 minutes');
  });

  it('fires 5 or 10 minutes early when asked', () => {
    const p = planQuestAlarms({ q0: { on: true, minutes: 21 * 60, lead: 10 } }, quests, notDone, now, 1);
    assert.equal(clock(p[0]!.date.getHours() * 60 + p[0]!.date.getMinutes()), '8:50 pm');
    assert.match(p[0]!.title, /^In 10 min/);
  });

  it('skips today once the quest is done, and times already past', () => {
    const doneToday = (_q: unknown, day: Date) => day.getDate() === 28;
    assert.equal(planQuestAlarms({ q0: { on: true, minutes: 21 * 60, lead: 0 } }, quests, doneToday, now, 2)[0]!.date.getDate(), 29);
    assert.equal(planQuestAlarms({ q0: { on: true, minutes: 8 * 60, lead: 0 } }, quests, notDone, now, 2)[0]!.date.getDate(), 29);
  });

  it('ignores alarms that are off or for quests that no longer exist', () => {
    assert.equal(planQuestAlarms({ q1: { on: false, minutes: 600, lead: 0 }, gone: { on: true, minutes: 600, lead: 0 } }, quests, notDone, now).length, 0);
  });

  it('formats clock times', () => {
    assert.equal(clock(7 * 60 + 5), '7:05 am');
    assert.equal(clock(-10), '11:50 pm');
  });
});
