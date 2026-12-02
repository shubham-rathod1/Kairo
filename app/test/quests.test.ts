// Run with `pnpm test` (node --test). Covers which quests show today and what the training quest says.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loggerFor, questsForToday, trainingDay } from '../src/lib/quests.ts';

type Q = { id: string; title: string; stat: 'strength' | 'discipline' | 'vitality' | 'wealth' | 'intellect' | 'charisma'; cadence: 'daily' | 'weekly'; xp: number };

const quests: Q[] = [
  { id: 'q0', title: 'Wake up at the same time', stat: 'discipline', cadence: 'daily', xp: 10 },
  { id: 'q1', title: 'Training: Full body A', stat: 'strength', cadence: 'daily', xp: 25 },
  { id: 'q2', title: 'Hit your protein target', stat: 'vitality', cadence: 'daily', xp: 15 },
  { id: 'q3', title: 'Log every expense', stat: 'wealth', cadence: 'daily', xp: 10 },
];
const plan = (split: string[], daysPerWeek = split.length, dailyProteinG: number | null = 120) => ({
  training: { split, daysPerWeek },
  diet: { style: 'any', dailyProteinG, notes: [] },
});
const notDone = () => false;

describe('training quest', () => {
  it('follows the split day by workouts logged this week', () => {
    const p = plan(['Push', 'Pull', 'Legs']);
    const shown = questsForToday(quests, p, { workoutsBeforeToday: 1, workedOutToday: false, isDone: notDone });
    assert.equal(shown.find((q) => q.id === 'q1')?.title, 'Training: Pull');
    assert.equal(trainingDay(p, 4, false)?.name, 'Pull');
  });

  it('keeps today\'s day once today is logged', () => {
    assert.equal(trainingDay(plan(['Push', 'Pull']), 0, true)?.name, 'Push');
  });

  it('hides on a Rest split day', () => {
    const shown = questsForToday(quests, plan(['Upper', 'Rest', 'Lower']), { workoutsBeforeToday: 1, workedOutToday: false, isDone: notDone });
    assert.equal(shown.some((q) => q.id === 'q1'), false);
  });

  it('hides once the weekly target is met, unless trained today', () => {
    const p = plan(['A', 'B', 'C'], 3);
    assert.equal(questsForToday(quests, p, { workoutsBeforeToday: 3, workedOutToday: false, isDone: notDone }).some((q) => q.id === 'q1'), false);
    assert.equal(questsForToday(quests, p, { workoutsBeforeToday: 3, workedOutToday: true, isDone: notDone }).some((q) => q.id === 'q1'), true);
  });

  it('stays when already ticked on a rest day, so XP never vanishes', () => {
    const shown = questsForToday(quests, plan(['Rest']), { workoutsBeforeToday: 0, workedOutToday: false, isDone: (q) => q.id === 'q1' });
    assert.equal(shown.some((q) => q.id === 'q1'), true);
  });

  it('renames a generic stored title too', () => {
    const generic = [{ ...quests[1]!, title: 'Training session' }];
    assert.equal(questsForToday(generic, plan(['Legs']), { workoutsBeforeToday: 0, workedOutToday: false, isDone: notDone })[0]?.title, 'Training: Legs');
  });
});

describe('protein quest', () => {
  it('hides when the plan has no protein target', () => {
    const ctx = { workoutsBeforeToday: 0, workedOutToday: false, isDone: notDone };
    assert.equal(questsForToday(quests, plan(['A'], 1, null), ctx).some((q) => q.id === 'q2'), false);
    assert.equal(questsForToday(quests, plan(['A'], 1, 120), ctx).some((q) => q.id === 'q2'), true);
  });
});

describe('quest loggers', () => {
  it('maps training, protein, expense and journal quests to their logger', () => {
    assert.deepEqual(
      quests.map((q) => loggerFor(q)),
      [null, '/log-workout', '/log-meal', '/log-money'],
    );
    assert.equal(loggerFor({ id: 'journal', title: 'Talk about your day', stat: 'intellect', cadence: 'daily', xp: 10 }), '/journal/new');
  });
});

describe('split progress', async () => {
  const { trainedDays, trainingDay } = await import('../src/lib/quests.ts');
  const p = { training: { daysPerWeek: 3, split: ['Full body A', 'Full body B', 'Full body A'] } } as never;
  it('counts training days, not sessions, and never resets on Monday', () => {
    const w = [{ day: '2026-11-27' }, { day: '2026-11-27' }, { day: '2026-11-30' }];
    assert.equal(trainedDays(w), 2);
    assert.equal(trainedDays(w, '2026-11-30'), 1);
  });
  it('moves one step along the split per training day', () => {
    // Day 1 done last Friday: Monday is Day 2, even though nothing was logged this week.
    assert.equal(trainingDay(p, 0, false, 1)?.index, 1);
    assert.equal(trainingDay(p, 0, false, 3)?.index, 0);
  });
});
