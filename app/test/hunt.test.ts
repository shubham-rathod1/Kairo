// Run with `pnpm test` (node --test). Covers the hunter theme: ranks, the streak flame and the weekly gate.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GATE_NAMES, flameOf, gateLine, gateName, gateOf, rankTitle, shiftDay, weekDays } from '../src/lib/hunt.ts';

describe('ranks', () => {
  it('names every tier and falls back for an unknown one', () => {
    assert.equal(rankTitle('ember'), 'Ember Hunter');
    assert.equal(rankTitle('mythic'), 'Mythic Hunter');
    assert.equal(rankTitle('nope'), 'Hunter');
  });
});

describe('flame', () => {
  const today = '2026-11-29';
  it('is cold with no history', () => {
    const f = flameOf([], today);
    assert.equal(f.state, 'cold');
    assert.equal(f.label, 'Light your flame');
  });
  it('is lit when fed today', () => {
    const f = flameOf([shiftDay(today, -1), today], today);
    assert.equal(f.state, 'lit');
    assert.equal(f.days, 2);
  });
  it('blazes from seven days', () => {
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(today, -i));
    assert.equal(flameOf(days, today).state, 'blazing');
  });
  it('burns low when yesterday was fed but today not yet', () => {
    const f = flameOf([shiftDay(today, -2), shiftDay(today, -1)], today);
    assert.equal(f.state, 'embers');
    assert.equal(f.days, 2);
  });
  it('goes out after a missed day', () => {
    const f = flameOf([shiftDay(today, -2)], today);
    assert.equal(f.state, 'cold');
    assert.equal(f.label, 'Flame is out');
  });
  it('crosses month ends', () => {
    assert.equal(shiftDay('2026-12-01', -1), '2026-11-30');
  });
});

describe('gate', () => {
  const week = 'w2026-11-23';
  const daily = [
    { id: 'q0', xp: 40 },
    { id: 'q1', xp: 60 },
  ];
  const weekly = [{ id: 'q5', xp: 150 }];

  it('spans Monday to Sunday', () => {
    assert.deepEqual(weekDays(week), ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']);
  });
  it('sets HP from five days of dailies plus the weeklies', () => {
    const g = gateOf({ week, today: '2026-11-23', daily, weekly, done: {} });
    assert.equal(g.hp, 650);
    assert.equal(g.daysLeft, 7);
    assert.equal(g.cleared, false);
  });
  it('counts XP dealt this week only', () => {
    const done = { '2026-11-22': ['q0'], '2026-11-23': ['q0', 'q1'], '2026-11-24': ['q1'], [week]: ['q5'] };
    const g = gateOf({ week, today: '2026-11-24', daily, weekly, done });
    assert.equal(g.dealt, 100 + 60 + 150);
    assert.equal(g.left, 650 - 310);
    assert.equal(g.daysLeft, 6);
  });
  it('clears once dealt reaches HP', () => {
    const done = Object.fromEntries(weekDays(week).slice(0, 5).map((d) => [d, ['q0', 'q1']]));
    const g = gateOf({ week, today: '2026-11-27', daily, weekly, done: { ...done, [week]: ['q5'] } });
    assert.equal(g.cleared, true);
    assert.equal(gateLine(g), 'Cleared with 2 days to spare.');
  });
  it('reports a past week as over', () => {
    const g = gateOf({ week, today: '2026-12-02', daily, weekly, done: { '2026-11-23': ['q0'] } });
    assert.equal(g.over, true);
    assert.equal(g.daysLeft, 0);
    assert.match(gateLine(g), /^Escaped at 6%/);
  });
  it('has a floor HP when there are no quests', () => {
    assert.equal(gateOf({ week, today: '2026-11-23', daily: [], weekly: [], done: {} }).hp, 200);
  });
  it('picks a stable name per week', () => {
    assert.equal(gateName(week), gateName(week));
    assert.ok(GATE_NAMES.includes(gateName(week) as (typeof GATE_NAMES)[number]));
  });
});
