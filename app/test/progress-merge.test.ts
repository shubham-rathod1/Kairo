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

describe('mergeProgress with tick records', () => {
  const D = '2026-11-29';
  const W = 'w2026-11-23';
  const tick = (on: boolean, at: number, xp = 10, stat: Stat = 'discipline', day = D) => ({ on, at, xp, stat, day });
  const base = { statXp: stats(), extraQuests: [] as ReturnType<typeof q>[] };

  it('tick on A, untick on B later: unticked everywhere, XP and streak follow', () => {
    // Both phones had q0 ticked (server copy); B unticks at 200 and pushes; A ticks q1 at 150 offline.
    const remote = { ...base, totalXp: 0, done: { [D]: [] }, activeDays: [], ticks: { [`${D}|q0`]: tick(false, 200) } };
    const local = { ...base, totalXp: 25, statXp: stats({ discipline: 10, intellect: 15 }), done: { [D]: ['q0', 'q1'] }, activeDays: [D], ticks: { [`${D}|q0`]: tick(true, 100), [`${D}|q1`]: tick(true, 150, 15, 'intellect') } };
    const m = mergeProgress(local, remote, xpOf);
    assert.deepEqual(m.done[D], ['q1']);
    assert.equal(m.totalXp, 15);
    assert.equal(m.statXp.discipline, 0);
    assert.equal(m.statXp.intellect, 15);
    assert.deepEqual(m.activeDays, [D]);
    // The same the other way round: B's untick is newer than A's tick.
    const back = mergeProgress(remote, local, xpOf);
    assert.deepEqual(back.done[D], ['q1']);
    assert.equal(back.totalXp, 15);
  });

  it('an untick of the only tick takes the day off the streak on both phones', () => {
    const remote = { ...base, totalXp: 0, done: { [D]: [] }, activeDays: ['2026-11-28'], ticks: { [`${D}|q0`]: tick(false, 200) } };
    const local = { ...base, totalXp: 10, statXp: stats({ discipline: 10 }), done: { [D]: ['q0'] }, activeDays: ['2026-11-28', D], ticks: { [`${D}|q0`]: tick(true, 100) } };
    const m = mergeProgress(local, remote, xpOf);
    assert.deepEqual(m.done[D], []);
    assert.equal(m.totalXp, 0);
    assert.deepEqual(m.activeDays, ['2026-11-28']);
  });

  it('a later tick beats an earlier untick', () => {
    const remote = { ...base, totalXp: 10, statXp: stats({ discipline: 10 }), done: { [D]: ['q0'] }, activeDays: [D], ticks: { [`${D}|q0`]: tick(true, 300) } };
    const local = { ...base, totalXp: 0, done: { [D]: [] }, activeDays: [], ticks: { [`${D}|q0`]: tick(false, 200) } };
    const m = mergeProgress(local, remote, xpOf);
    assert.deepEqual(m.done[D], ['q0']);
    assert.equal(m.totalXp, 10);
  });

  it('tick on A and a different quest on B: both stay, XP for both', () => {
    const remote = { ...base, totalXp: 10, statXp: stats({ discipline: 10 }), done: { [D]: ['q0'] }, activeDays: [D], ticks: { [`${D}|q0`]: tick(true, 100) } };
    const local = { ...base, totalXp: 15, statXp: stats({ intellect: 15 }), done: { [D]: ['q1'] }, activeDays: [D], ticks: { [`${D}|q1`]: tick(true, 120, 15, 'intellect') } };
    const m = mergeProgress(local, remote, xpOf);
    assert.deepEqual(m.done[D], ['q0', 'q1']);
    assert.equal(m.totalXp, 25);
    assert.deepEqual([m.statXp.discipline, m.statXp.intellect], [10, 15]);
  });

  it('an untick beats a tick from an older record (no tick records), taking its XP back', () => {
    const remote = { ...base, totalXp: 10, statXp: stats({ discipline: 10 }), done: { [D]: ['q0'] }, activeDays: [D] };
    const local = { ...base, totalXp: 0, done: { [D]: [] }, activeDays: [], ticks: { [`${D}|q0`]: tick(false, 50) } };
    const m = mergeProgress(local, remote, xpOf);
    assert.deepEqual(m.done[D], []);
    assert.equal(m.totalXp, 0);
    assert.equal(m.statXp.discipline, 0);
  });

  it('a weekly tick made today keeps today on the streak after the daily one is unticked', () => {
    const remote = { ...base, totalXp: 30, statXp: stats({ discipline: 30 }), done: { [D]: [], [W]: ['q3'] }, activeDays: [D], ticks: { [`${D}|q0`]: tick(false, 200), [`${W}|q3`]: tick(true, 100, 30) } };
    const local = { ...base, totalXp: 40, statXp: stats({ discipline: 40 }), done: { [D]: ['q0'], [W]: ['q3'] }, activeDays: [D], ticks: { [`${D}|q0`]: tick(true, 150), [`${W}|q3`]: tick(true, 100, 30) } };
    const m = mergeProgress(local, remote, xpOf);
    assert.deepEqual(m.done[D], []);
    assert.equal(m.totalXp, 30);
    assert.deepEqual(m.activeDays, [D]);
  });

  it('a removed added quest stays removed; one added again after the removal comes back', () => {
    const remote = { ...base, totalXp: 0, done: {}, activeDays: [], extraQuests: [{ ...q('x1', 'Stretch'), addedAt: 10 }, { ...q('journal', 'Journal'), addedAt: 10 }], removed: {} };
    const local = { ...base, totalXp: 0, done: {}, activeDays: [], extraQuests: [{ ...q('journal', 'Journal'), addedAt: 300 }], removed: { x1: 200, journal: 200 } };
    const m = mergeProgress(local, remote, xpOf);
    assert.deepEqual(m.extraQuests.map((x) => x.id), ['journal']);
    assert.equal(m.removed?.x1, 200);
    // And from the other side.
    assert.deepEqual(mergeProgress(remote, local, xpOf).extraQuests.map((x) => x.id), ['journal']);
  });

  it('old-format records on both sides still merge as before', () => {
    const remote = { totalXp: 10, statXp: stats({ discipline: 10 }), done: { [D]: ['q0'] }, activeDays: [D], extraQuests: [q('x2', 'Walk')] };
    const local = { totalXp: 15, statXp: stats({ intellect: 15 }), done: { [D]: ['q1'] }, activeDays: [D], extraQuests: [] };
    const m = mergeProgress(local, remote, xpOf);
    assert.deepEqual(m.done[D], ['q0', 'q1']);
    assert.equal(m.totalXp, 25);
    assert.deepEqual(m.extraQuests.map((x) => x.id), ['x2']);
    assert.deepEqual(m.activeDays, [D]);
  });

  it('keeps the higher level seen', () => {
    const a = { ...base, totalXp: 0, done: {}, activeDays: [], levelSeen: 4 };
    const b = { ...base, totalXp: 0, done: {}, activeDays: [], levelSeen: 2 };
    assert.equal(mergeProgress(a, b, xpOf).levelSeen, 4);
    assert.equal(mergeProgress(b, a, xpOf).levelSeen, 4);
  });
});

describe('remapTicks', () => {
  it("moves today's tick records with their quest and drops ones whose quest left", async () => {
    const { remapTicks } = await import('../src/lib/progress-merge.ts');
    const t = { on: true, at: 1, xp: 10, stat: 'discipline' as const, day: 'd' };
    const out = remapTicks({ 'd|q0': t, 'd|q1': t, 'd|x1': t, 'old|q0': t }, ['d'], new Map([['q0', 'q2']]));
    assert.deepEqual(Object.keys(out).sort(), ['d|q2', 'd|x1', 'old|q0']);
  });
});

describe('levelUp', () => {
  it('shows a level only the first time it is reached', async () => {
    const { levelUp, xpForNextLevel } = await import('../src/lib/progress.ts');
    const past = xpForNextLevel(1); // exactly level 2
    let r = levelUp(1, past - 10, past);
    assert.deepEqual(r, { show: 2, seen: 2 });
    // Untick back below level 2, tick again: no second level-up.
    r = levelUp(r.seen, past, past - 10);
    assert.deepEqual(r, { show: null, seen: 2 });
    r = levelUp(r.seen, past - 10, past);
    assert.deepEqual(r, { show: null, seen: 2 });
    // Level 3 still shows.
    assert.equal(levelUp(2, past, past + xpForNextLevel(2)).show, 3);
  });
});
