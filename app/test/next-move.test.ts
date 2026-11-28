// Run with `pnpm test` (node --test). Covers the rules behind the "Next move" card on Quests.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { nextMove, type MoveInput } from '../src/lib/next-move.ts';

const daily: MoveInput['daily'] = [
  { id: 'q0', title: 'Wake up at the same time', xp: 10, done: false, logger: null },
  { id: 'q1', title: 'Training: Push', xp: 25, done: false, logger: '/log-workout' },
  { id: 'q2', title: 'Hit your protein target', xp: 15, done: false, logger: '/log-meal' },
];
const base: MoveInput = { hour: 9, training: { name: 'Push', rest: false }, workedOutToday: false, journaledToday: false, daily };

describe('next move', () => {
  it('asks for the workout on a training evening', () => {
    const m = nextMove({ ...base, hour: 18 });
    assert.equal(m.title, "Log today's Push");
    assert.deepEqual(m.action, { label: 'Log workout', route: '/log-workout' });
  });

  it('skips the workout on a rest day or once logged', () => {
    assert.notEqual(nextMove({ ...base, hour: 18, training: { name: 'Rest', rest: true } }).title, "Log today's Rest");
    assert.notEqual(nextMove({ ...base, hour: 18, workedOutToday: true }).title, "Log today's Push");
  });

  it('asks for the journal late in the evening when there is no entry', () => {
    const m = nextMove({ ...base, hour: 21, workedOutToday: true });
    assert.deepEqual(m.action, { label: 'Open journal', route: '/journal/new' });
    assert.equal(nextMove({ ...base, hour: 21, workedOutToday: true, journaledToday: true }).title, 'Wake up at the same time');
  });

  it('otherwise picks the first open quest: Mark done, or its logger', () => {
    assert.deepEqual(nextMove(base).action, { label: 'Mark done', questId: 'q0' });
    const m = nextMove({ ...base, daily: daily.map((q, i) => ({ ...q, done: i === 0 })) });
    assert.deepEqual(m.action, { label: 'Log workout', route: '/log-workout' });
  });

  it('says the day is cleared, with a journal button only if there is no entry', () => {
    const allDone = daily.map((q) => ({ ...q, done: true }));
    const m = nextMove({ ...base, workedOutToday: true, daily: allDone });
    assert.equal(m.title, 'Day cleared');
    assert.equal(m.action && 'route' in m.action ? m.action.route : null, '/journal/new');
    assert.equal(nextMove({ ...base, workedOutToday: true, journaledToday: true, daily: allDone }).action, null);
  });
});
