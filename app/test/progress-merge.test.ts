// Run with `pnpm test` (node --test). Two phones' progress merges without losing ticks, and a new plan
// does not leave ticks on the wrong quests.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mergeProgress, remapDone } from '../src/lib/progress-merge.ts';

type Stat = 'strength' | 'discipline' | 'vitality' | 'wealth' | 'intellect' | 'charisma';
const stats = (o: Partial<Record<Stat, number>> = {}) => ({ strength: 0, discipline: 0, vitality: 0, wealth: 0, intellect: 0, charisma: 0, ...o });
const q = (id: string, title: string, xp = 10, stat: Stat = 'discipline', cadence: 'daily' | 'weekly' = 'daily') => ({ id, title, xp, stat, cadence });
const lookup = new Map([q('q0', 'Wake up', 10), q('q1', 'Read', 15, 'intellect'), q('x1', 'Stretch', 25, 'vitality')].map((x) => [x.id, x]));
const xpOf = (id: string) => lookup.get(id) ?? null;

describe('mergeProgress', () => {
  it('keeps ticks from both phones and adds XP only for the ones the other phone lacks', () => {
    const remote = { totalXp: 110, statXp: stats({ discipline: 110 }), done: { '2026-11-29': ['q0'] }, activeDays: ['2026-11-28', '2026-11-29'], extraQuests: [] };
    const local = { totalXp: 115, statXp: stats({ discipline: 100, intellect: 15 }), done: { '2026-11-29': ['q1'] }, activeDays: ['2026-11-29'], extraQuests: [] };
    const m = mergeProgress(local, remote, xpOf);
    assert.deepEqual(m.done['2026-11-29'], ['q0', 'q1']);
    assert.equal(m.totalXp, 125);
    assert.equal(m.statXp.intellect, 15);
    assert.equal(m.statXp.discipline, 110);
    assert.deepEqual(m.activeDays, ['2026-11-28', '2026-11-29']);
  });

  it('a tick both phones have counts once', () => {
    const p = { totalXp: 10, statXp: stats({ discipline: 10 }), done: { d: ['q0'] }, activeDays: ['d'], extraQuests: [] };
    const m = mergeProgress(p, p, xpOf);
    assert.equal(m.totalXp, 10);
    assert.deepEqual(m.done.d, ['q0']);
  });

  it('keeps a quest added on either phone, and an unknown tick adds no XP', () => {
    const remote = { totalXp: 0, statXp: stats(), done: {}, activeDays: [], extraQuests: [q('x2', 'Walk')] };
    const local = { totalXp: 99, statXp: stats(), done: { d: ['gone'], e: ['x1'] }, activeDays: ['d'], extraQuests: [q('x1', 'Stretch', 25, 'vitality')] };
    const m = mergeProgress(local, remote, xpOf);
    assert.deepEqual(m.extraQuests.map((x) => x.id), ['x2', 'x1']);
    assert.equal(m.totalXp, 25);
    assert.equal(m.statXp.vitality, 25);
  });
});

describe('remapDone', () => {
  const before = [q('q0', 'Wake up'), q('q1', 'Training: Push', 25, 'strength'), q('q2', 'Read', 15, 'intellect'), q('q3', 'Weekly review', 30, 'discipline', 'weekly')];
  const after = [q('q0', 'Drink water'), q('q1', 'Wake up'), q('q2', 'Training: Full body', 25, 'strength'), q('q3', 'Weekly review', 30, 'discipline', 'weekly')];
  const training = (a: { title: string }, b: { title: string }) => a.title.startsWith('Training') && b.title.startsWith('Training');

  it("moves today's ticks to the same quest in the new plan and drops ticks whose quest left", () => {
    const done = { '2026-11-29': ['q0', 'q1', 'q2', 'x9'], 'w2026-11-23': ['q3'], '2026-11-28': ['q0', 'q2'] };
    const out = remapDone(done, ['2026-11-29', 'w2026-11-23'], before, after, training);
    // Wake up q0 -> q1, Training q1 -> q2, Read left the plan, the added quest x9 stays.
    assert.deepEqual(out['2026-11-29'], ['q1', 'q2', 'x9']);
    assert.deepEqual(out['w2026-11-23'], ['q3']);
    // Yesterday is history: untouched.
    assert.deepEqual(out['2026-11-28'], ['q0', 'q2']);
  });

  it('a new plan quest that took an old id does not show as ticked', () => {
    const out = remapDone({ d: ['q0'] }, ['d'], [q('q0', 'Read')], [q('q0', 'Meditate')], () => false);
    assert.deepEqual(out.d, []);
  });
});

describe('remapById', () => {
  it('moves alarms to the new ids and drops ones whose quest left', async () => {
    const { planIdMap, remapById } = await import('../src/lib/progress-merge.ts');
    const map = planIdMap([q('q0', 'Read'), q('q1', 'Walk')], [q('q0', 'Walk'), q('q1', 'Meditate')], () => false);
    assert.deepEqual(remapById({ q0: 'read-alarm', q1: 'walk-alarm', x5: 'mine' }, map), { x5: 'mine', q0: 'walk-alarm' });
  });
});
