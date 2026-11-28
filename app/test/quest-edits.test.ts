// Run with `pnpm test` (node --test). Covers how the user's quest edits combine with the plan.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { applyPeriodEdits, emptyEdits, hideIn, renameIn, prunePeriods, remapEdits, resolveQuests, updatePeriod, type EditableQuest, type QuestEdits } from '../src/lib/quest-edits.ts';
import { isProteinQuest, isTrainingQuest, loggerFor, questsForToday } from '../src/lib/quests.ts';

const plan: EditableQuest[] = [
  { id: 'q0', title: 'Wake up at the same time', stat: 'discipline', cadence: 'daily', xp: 10 },
  { id: 'q1', title: 'Training session', stat: 'strength', cadence: 'daily', xp: 25 },
  { id: 'q2', title: 'Hit your protein target', stat: 'vitality', cadence: 'daily', xp: 15 },
  { id: 'q3', title: 'Review your budget', stat: 'wealth', cadence: 'weekly', xp: 30 },
];
const extra: EditableQuest[] = [{ id: 'xabc', title: 'Read 10 pages', stat: 'intellect', cadence: 'daily', xp: 10 }];
const keys = { day: '2026-11-28', week: 'w2026-11-23' };
const edits: QuestEdits = { renamed: { q0: { title: 'Up at 6:30', base: 'Wake up at the same time' } }, hidden: { q3: 'Review your budget' } };

describe('quest resolution', () => {
  it('applies permanent renames and removals, then the added quests', () => {
    const list = resolveQuests(plan, extra, edits);
    assert.deepEqual(list.map((q) => q.id), ['q0', 'q1', 'q2', 'xabc']);
    assert.equal(list[0]!.title, 'Up at 6:30');
    assert.equal(list[0]!.base, 'Wake up at the same time');
  });

  it('treats an older record with no edits as the plain plan', () => {
    assert.deepEqual(resolveQuests(plan, [], undefined).map((q) => q.title), plan.map((q) => q.title));
  });

  it('layers today-only edits over the permanent list', () => {
    const base = resolveQuests(plan, extra, edits);
    let periods = updatePeriod({}, keys, keys.day, (e) => ({ ...e, hidden: ['q2'], renamed: { xabc: 'Read 20 pages' } }));
    periods = updatePeriod(periods, keys, keys.day, (e) => ({ ...e, added: [{ id: 't1', title: 'Call mum', stat: 'charisma', cadence: 'daily', xp: 10 }] }));
    const shown = applyPeriodEdits(base, periods, keys);
    assert.deepEqual(shown.map((q) => q.title), ['Up at 6:30', 'Training session', 'Read 20 pages', 'Call mum']);
  });

  it('lets today-only edits expire on their own', () => {
    const old = { '2026-11-27': { renamed: { q0: 'Yesterday only' }, hidden: ['q1'], added: [] } };
    const shown = applyPeriodEdits(resolveQuests(plan, [], undefined), old, keys);
    assert.equal(shown.length, plan.length);
    assert.equal(shown[0]!.title, plan[0]!.title);
    assert.deepEqual(Object.keys(prunePeriods(old, keys)), []);
  });

  it('keeps weekly one-offs for the whole week', () => {
    const periods = updatePeriod({}, keys, keys.week, (e) => ({ ...e, hidden: ['q3'] }));
    const shown = applyPeriodEdits(resolveQuests(plan, [], undefined), periods, { day: '2026-11-29', week: keys.week });
    assert.equal(shown.some((q) => q.id === 'q3'), false);
  });

  it('keeps smart quests smart after a rename', () => {
    const renamed = resolveQuests(plan, [], { renamed: { q1: { title: 'Gym', base: 'Training session' }, q2: { title: 'Eat clean', base: 'Hit your protein target' } }, hidden: {} });
    const gym = renamed.find((q) => q.id === 'q1')!;
    assert.equal(isTrainingQuest(gym), true);
    assert.equal(loggerFor(gym), '/log-workout');
    assert.equal(isProteinQuest(renamed.find((q) => q.id === 'q2')!), true);
    const p = { training: { split: ['Rest'], daysPerWeek: 3 }, diet: { style: 'any', dailyProteinG: 120, notes: [] } };
    // Rest day: the renamed training quest still hides; on a training day it keeps the user's title.
    assert.equal(questsForToday(renamed, p, { workoutsBeforeToday: 0, workedOutToday: false, isDone: () => false }).some((q) => q.id === 'q1'), false);
    const legs = { ...p, training: { split: ['Legs'], daysPerWeek: 3 } };
    assert.equal(questsForToday(renamed, legs, { workoutsBeforeToday: 0, workedOutToday: false, isDone: () => false }).find((q) => q.id === 'q1')?.title, 'Gym');
  });
});

describe('edit my plan', () => {
  it('moves edits to the same quest in the new plan and drops ones that are gone', () => {
    const next: EditableQuest[] = [
      { id: 'q0', title: 'Training: Push', stat: 'strength', cadence: 'daily', xp: 25 },
      { id: 'q1', title: 'Wake up at the same time', stat: 'discipline', cadence: 'daily', xp: 10 },
    ];
    const e: QuestEdits = { renamed: { q0: { title: 'Up at 6:30', base: 'Wake up at the same time' }, q1: { title: 'Gym', base: 'Training session' } }, hidden: { q3: 'Review your budget' } };
    const out = remapEdits(e, next, (old, q) => isTrainingQuest({ ...q, title: old }) && isTrainingQuest(q));
    assert.deepEqual(out, { renamed: { q1: { title: 'Up at 6:30', base: 'Wake up at the same time' }, q0: { title: 'Gym', base: 'Training: Push' } }, hidden: {} });
    assert.deepEqual(remapEdits(undefined, next, () => false), emptyEdits());
  });
});

describe('XP and streak stay put', () => {
  const progress = {
    totalXp: 340,
    statXp: { strength: 50, discipline: 120, vitality: 30, wealth: 40, intellect: 100, charisma: 0 },
    done: { [keys.day]: ['q0', 'xabc'], [keys.week]: ['q3'] },
    activeDays: ['2026-11-26', '2026-11-27', keys.day],
  };
  const state = { ...progress, quests: resolveQuests(plan, extra, undefined), extraQuests: extra, questEdits: emptyEdits(), periodEdits: {} };
  const apply = (next: ReturnType<typeof hideIn>) => ({ ...state, ...next! });

  it('removing a quest done today keeps its XP and done history', () => {
    for (const scope of ['period', 'always'] as const) {
      const after = apply(hideIn(state, 'q0', scope, keys));
      assert.deepEqual({ totalXp: after.totalXp, statXp: after.statXp, done: after.done, activeDays: after.activeDays }, progress);
      const shown = applyPeriodEdits(resolveQuests(plan, after.extraQuests, after.questEdits), after.periodEdits, keys);
      assert.equal(shown.some((q) => q.id === 'q0'), false);
    }
    const gone = apply(hideIn(state, 'xabc', 'always', keys));
    assert.equal(gone.extraQuests.length, 0);
    assert.deepEqual(gone.done, progress.done);
  });

  it('renaming keeps the id, so the quest stays done', () => {
    const after = apply(renameIn(state, 'q0', 'Up at 6:30', 'always', keys));
    const q = resolveQuests(plan, after.extraQuests, after.questEdits).find((x) => x.title === 'Up at 6:30')!;
    assert.equal(q.id, 'q0');
    assert.equal(after.done[keys.day]!.includes(q.id), true);
    assert.equal(after.totalXp, progress.totalXp);
  });

  it('renaming back to the plan title clears the edit', () => {
    const once = apply(renameIn(state, 'q0', 'Up at 6:30', 'always', keys));
    const back = apply(renameIn({ ...once, quests: resolveQuests(plan, once.extraQuests, once.questEdits) }, 'q0', 'Wake up at the same time', 'always', keys));
    assert.deepEqual(back.questEdits.renamed, {});
  });

  it('a today-only rename does not touch the permanent list', () => {
    const after = apply(renameIn(state, 'q2', 'Protein 120 g', 'period', keys));
    assert.deepEqual(after.questEdits, emptyEdits());
    assert.equal(applyPeriodEdits(state.quests, after.periodEdits, keys).find((q) => q.id === 'q2')?.title, 'Protein 120 g');
    assert.equal(applyPeriodEdits(state.quests, after.periodEdits, { day: '2026-11-29', week: keys.week }).find((q) => q.id === 'q2')?.title, 'Hit your protein target');
  });
});
