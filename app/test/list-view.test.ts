// Run with `pnpm test` (node --test). Long quest lists cap, fold done quests away and keep fresh ticks in place.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { groupBy, moreLabel, questLayout } from '../src/lib/list-view.ts';

const qs = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `q${i}`, stat: i % 2 ? 'wealth' : 'vitality' }));
const ids = (l: { id: string }[]) => l.map((q) => q.id);
const none = new Set<string>();

describe('questLayout', () => {
  it('short lists show every open quest; done ones go to the done group, not crossed out in the list', () => {
    const done = new Set(['q0', 'q2']);
    const l = questLayout(qs(5), (q) => done.has(q.id), none, false);
    assert.deepEqual(ids(l.shown), ['q1', 'q3', 'q4']);
    assert.equal(l.hidden, 0);
    assert.deepEqual(ids(l.done), ['q0', 'q2']);
  });

  it('a quest is never in both the list and the done group', () => {
    for (const n of [3, 6, 7, 20]) {
      const done = new Set(['q0', 'q1']);
      const l = questLayout(qs(n), (q) => done.has(q.id), new Set(['q1']), true);
      const shown = new Set(ids(l.shown));
      assert.ok(ids(l.done).every((id) => !shown.has(id)), `n=${n}`);
      assert.equal(l.shown.length + l.done.length, n);
    }
  });

  it('long lists cap open quests and fold done ones', () => {
    const done = new Set(['q0', 'q1', 'q2']);
    const l = questLayout(qs(20), (q) => done.has(q.id), none, false);
    assert.equal(l.shown.length, 6);
    assert.equal(l.shown[0]!.id, 'q3');
    assert.equal(l.hidden, 11);
    assert.deepEqual(ids(l.done), ['q0', 'q1', 'q2']);
  });

  it('expanded shows every open quest', () => {
    const l = questLayout(qs(20), () => false, none, true);
    assert.equal(l.shown.length, 20);
    assert.equal(l.hidden, 0);
  });

  it('a quest ticked a moment ago stays in place while its check animates', () => {
    const done = new Set(['q1']);
    const l = questLayout(qs(10), (q) => done.has(q.id), new Set(['q1']), false);
    assert.deepEqual(ids(l.shown), ['q0', 'q1', 'q2', 'q3', 'q4', 'q5']);
    assert.deepEqual(l.done, []);
  });

  it('every quest done: the main list is empty and all sit in the done group', () => {
    for (const n of [4, 8]) {
      const l = questLayout(qs(n), () => true, none, false);
      assert.deepEqual(l.shown, []);
      assert.equal(l.done.length, n);
    }
  });

  it('an empty list is empty', () => {
    assert.deepEqual(questLayout([], () => false, none, false), { shown: [], hidden: 0, done: [] });
  });
});

describe('groupBy', () => {
  it('groups in first-seen order', () => {
    const g = groupBy(qs(4), (q) => q.stat);
    assert.deepEqual(
      g.map((x) => [x.key, ids(x.items)]),
      [
        ['vitality', ['q0', 'q2']],
        ['wealth', ['q1', 'q3']],
      ],
    );
  });
});

describe('moreLabel', () => {
  it('says how many are left', () => {
    assert.equal(moreLabel(5, 5), null);
    assert.equal(moreLabel(14, 10), 'Show 4 more');
    assert.equal(moreLabel(45, 10), 'Show 10 more (35 left)');
  });
});
