// Run with `pnpm test` (node --test). Train v2: the week (workouts with weekdays), workout items, and the
// numbers on the live and quick loggers (units, volume, records). Every number shown must add up.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { addPicked, bumpReps, bumpRest, bumpSets, newItem, restLabel } from '../src/lib/train/items.ts';
import { KG_PER_LB, bestBefore, isRecord, recordGain, recordsIn, setLabel, shownWeight, summarise, toKg, volumeOf, workoutSets, workoutVolume } from '../src/lib/train/sets.ts';
import { TEMPLATES, findTemplate, isRestName, setsFor, templateForName } from '../src/lib/train/templates.ts';
import { questsForToday, weekTrainingDay } from '../src/lib/quests.ts';
import {
  SPREAD,
  dayBit,
  dayCount,
  daysLabel,
  hasDay,
  keyOf,
  missedDay,
  plannedMask,
  seedFromSplit,
  setWorkoutDay,
  shortName,
  spreadSplit,
  weekCount,
  weekOf,
  weekStatus,
  weekdayOf,
  whenLabel,
  workoutOn,
  workoutOnDay,
  type SplitEntry,
} from '../src/lib/train/week.ts';

const mask = (...days: number[]) => days.reduce((m, d) => m | dayBit(d), 0);
// Wednesday 3 Dec 2025, noon local.
const WED = new Date(2025, 11, 3, 12);
const W = [
  { id: 'legs', name: 'Leg day', days: mask(0) },
  { id: 'chest', name: 'Chest', days: mask(2) },
  { id: 'back', name: 'Back', days: mask(4) },
  { id: 'home', name: 'Home full body', days: mask(5) },
  { id: 'arms', name: 'Arms', days: 0 },
];

describe('weekdays and masks', () => {
  it('Monday is 0 and Sunday is 6', () => {
    assert.equal(weekdayOf(new Date(2025, 11, 1)), 0); // Mon 1 Dec 2025
    assert.equal(weekdayOf(new Date(2025, 11, 7)), 6); // Sun 7 Dec 2025
    assert.equal(weekdayOf(WED), 2);
  });
  it('reads, counts and names days', () => {
    assert.ok(hasDay(mask(0, 3), 3));
    assert.ok(!hasDay(mask(0, 3), 1));
    assert.ok(!hasDay(undefined, 0));
    assert.equal(dayCount(mask(0, 2, 4)), 3);
    assert.equal(dayCount(0), 0);
    assert.equal(daysLabel(mask(0, 3)), 'Mon, Thu');
    assert.equal(daysLabel(127), 'Every day');
    assert.equal(daysLabel(0), '');
    assert.equal(plannedMask(W), mask(0, 2, 4, 5));
  });
  it('finds the workout for a day, none on a rest day', () => {
    assert.equal(workoutOnDay(W, 0)?.id, 'legs');
    assert.equal(workoutOnDay(W, 1), undefined);
    assert.equal(workoutOn(W, WED)?.id, 'chest');
    assert.equal(workoutOn(W, new Date(2025, 11, 7))?.id, undefined);
  });
  it('short names fit the week strip', () => {
    assert.equal(shortName('Leg day'), 'Leg');
    assert.equal(shortName('  Home full body '), 'Home');
    assert.equal(shortName('Superlongname'), 'Superl');
    assert.equal(shortName(''), '');
  });
});

describe('one workout per day', () => {
  it('turning a day on takes it from the workout that had it', () => {
    const { workouts, movedFrom } = setWorkoutDay(W, 'arms', 0, true);
    assert.equal(movedFrom?.id, 'legs');
    assert.equal(workouts.find((w) => w.id === 'arms')!.days, mask(0));
    assert.equal(workouts.find((w) => w.id === 'legs')!.days, 0);
    // Every day has at most one workout.
    for (let d = 0; d < 7; d++) assert.ok(workouts.filter((w) => hasDay(w.days, d)).length <= 1);
  });
  it('turning a free day on moves nothing, off removes only that day', () => {
    const on = setWorkoutDay(W, 'legs', 3, true);
    assert.equal(on.movedFrom, null);
    assert.equal(on.workouts.find((w) => w.id === 'legs')!.days, mask(0, 3));
    const off = setWorkoutDay(on.workouts, 'legs', 0, false);
    assert.equal(off.workouts.find((w) => w.id === 'legs')!.days, mask(3));
    assert.equal(off.movedFrom, null);
  });
  it('the same day again keeps it, and bad input changes nothing', () => {
    const again = setWorkoutDay(W, 'legs', 0, true);
    assert.equal(again.movedFrom, null);
    assert.equal(again.workouts.find((w) => w.id === 'legs')!.days, mask(0));
    assert.equal(setWorkoutDay(W, 'nope', 1, true).workouts, W);
    assert.equal(setWorkoutDay(W, 'legs', 7, true).workouts, W);
    assert.equal(setWorkoutDay(W, 'legs', -1, true).workouts, W);
  });
});

describe('this week', () => {
  it('runs Monday to Sunday, across a month end too', () => {
    const days = weekOf(WED).map(keyOf);
    assert.deepEqual(days, ['2025-12-01', '2025-12-02', '2025-12-03', '2025-12-04', '2025-12-05', '2025-12-06', '2025-12-07']);
    assert.deepEqual(weekOf(new Date(2026, 0, 1, 9)).map(keyOf), ['2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04']);
    // Sunday belongs to the week that started the Monday before.
    assert.equal(keyOf(weekOf(new Date(2025, 11, 7, 23, 59))[0]!), '2025-12-01');
    // Across the spring clock change (Europe, 30 Mar 2025) the days stay whole.
    assert.equal(new Set(weekOf(new Date(2025, 2, 30, 12)).map(keyOf)).size, 7);
  });
  it('marks done, missed, today, planned and rest', () => {
    const week = weekStatus(W, ['2025-12-01'], WED);
    assert.deepEqual(
      week.map((d) => d.state),
      ['done', 'rest', 'today', 'rest', 'planned', 'planned', 'rest'],
    );
    assert.equal(week[2]!.isToday, true);
    const missed = weekStatus(W, [], WED);
    assert.equal(missed[0]!.state, 'missed');
  });
  it('an unplanned day with a workout counts as done, and two logs on one day count once', () => {
    const week = weekStatus(W, ['2025-12-02', '2025-12-02', '2025-12-01'], WED);
    assert.equal(week[1]!.state, 'done');
    assert.deepEqual(weekCount(week), { done: 2, planned: 4 });
  });
  it('today turns done once something is logged; extra days can pass the plan', () => {
    const week = weekStatus(W, ['2025-12-01', '2025-12-02', '2025-12-03'], WED);
    assert.equal(week[2]!.state, 'done');
    const all = weekStatus([{ id: 'a', name: 'A', days: mask(0) }], ['2025-12-01', '2025-12-02'], WED);
    assert.deepEqual(weekCount(all), { done: 2, planned: 1 });
  });
  it('logs from last week do not count this week', () => {
    assert.deepEqual(weekCount(weekStatus(W, ['2025-11-30', '2025-11-24'], WED)), { done: 0, planned: 4 });
  });
});

describe('missed day to catch up', () => {
  const restToday = new Date(2025, 11, 2, 12); // Tuesday: no workout planned
  it('offers the latest missed day before today', () => {
    const m = missedDay(weekStatus(W, [], restToday));
    assert.equal(m?.workout?.id, 'legs');
    assert.equal(whenLabel(m!, restToday), 'yesterday');
    const thu = new Date(2025, 11, 4, 12);
    const m2 = missedDay(weekStatus(W, [], thu));
    assert.equal(m2?.workout?.id, 'chest');
    assert.equal(whenLabel(missedDay(weekStatus([{ id: 'l', name: 'L', days: mask(0) }], [], thu))!, thu), 'on Monday');
  });
  it('nothing to catch up after a later workout, once today is logged, or on Monday', () => {
    // Trained Wednesday, so Monday's miss is history by Thursday.
    assert.equal(missedDay(weekStatus(W, ['2025-12-03'], new Date(2025, 11, 4, 12))), null);
    // A log on a rest day (Tuesday) does not hide the Wednesday that came after it.
    assert.equal(missedDay(weekStatus(W, ['2025-12-02'], new Date(2025, 11, 4, 12)))?.workout?.id, 'chest');
    assert.equal(missedDay(weekStatus(W, ['2025-12-02'], restToday)), null);
    assert.equal(missedDay(weekStatus(W, [], new Date(2025, 11, 1, 12))), null);
  });
});

describe('training days for N a week', () => {
  it('spreads 1 to 7 days, never twice on a day', () => {
    for (let n = 1; n <= 7; n++) {
      assert.equal(SPREAD[n]!.length, n);
      assert.equal(new Set(SPREAD[n]).size, n);
    }
  });
  it('maps a split onto the week in order, and goes round it for more days', () => {
    const three = spreadSplit([{ rest: false }, { rest: false }, { rest: false }], 3);
    assert.deepEqual(three, [mask(0), mask(2), mask(4)]);
    const ppl6 = spreadSplit([{ rest: false }, { rest: false }, { rest: false }], 6);
    assert.deepEqual(ppl6, [mask(0, 3), mask(1, 4), mask(2, 5)]);
    // Rest entries get no day; a split longer than the week's days leaves the last ones without a day.
    assert.deepEqual(spreadSplit([{ rest: false }, { rest: true }, { rest: false }], 2), [mask(1), 0, mask(4)]);
    assert.deepEqual(spreadSplit([{ rest: false }, { rest: false }, { rest: false }, { rest: false }], 3), [mask(0), mask(2), mask(4), 0]);
    assert.deepEqual(spreadSplit([{ rest: true }], 3), [0]);
    assert.deepEqual(spreadSplit([], 3), []);
    // Out-of-range days a week are clamped.
    assert.equal(dayCount(spreadSplit([{ rest: false }], 12)[0]), 7);
    assert.equal(dayCount(spreadSplit([{ rest: false }, { rest: false }], 0)[0]! | spreadSplit([{ rest: false }, { rest: false }], 0)[1]!), 2);
  });
});

describe('the week from an older split', () => {
  type R = { id: string; name: string; days?: number; templateId?: string; items: { exerciseId: string; sets: number; reps: string; rest: number }[] };
  const asTemplate = (d: SplitEntry): R | null => {
    const t = findTemplate(d.templateId) ?? templateForName(d.name);
    if (!t || t.days || t.id === 'rest') return null;
    return { id: `t-${t.id}`, name: d.templateId ? t.name : d.name, templateId: t.id, items: t.items.map((it) => ({ ...it, sets: setsFor(it, 'beginner') })) };
  };
  const entry = (name: string, extra: Partial<SplitEntry> = {}): SplitEntry => ({ name, rest: isRestName(name), ...extra });

  it("turns Kairo's suggestion into template copies on spread days", () => {
    const out = seedFromSplit([entry('Upper'), entry('Lower'), entry('Rest'), entry('Full body')], [], 3, asTemplate);
    assert.deepEqual(
      out.map((r) => [r.id, r.days]),
      [
        ['t-upper', mask(0)],
        ['t-lower', mask(2)],
        ['t-full-body', mask(4)],
      ],
    );
    // Copies use the level's sets.
    assert.equal(out[0]!.items[0]!.sets, setsFor(findTemplate('upper')!.items[0]!, 'beginner'));
  });
  it('two split days with the same template share one workout with both days', () => {
    const out = seedFromSplit([entry('Full body A'), entry('Full body B')], [], 2, asTemplate);
    assert.equal(out.length, 1);
    assert.equal(out[0]!.days, mask(1, 4));
  });
  it("uses the user's own workout and their template copy, and adds nothing twice", () => {
    const mine: R[] = [
      { id: 'r1', name: 'Upper A', items: [] },
      { id: 'copy', name: 'My legs', templateId: 'legs', items: [] },
    ];
    const out = seedFromSplit([entry('Upper A', { routineId: 'r1' }), entry('Leg day', { templateId: 'legs' })], mine, 2, asTemplate);
    assert.equal(out.length, 2);
    assert.equal(out.find((r) => r.id === 'r1')!.days, mask(1));
    assert.equal(out.find((r) => r.id === 'copy')!.days, mask(4));
    // Running it on its own result keeps the same workouts (no duplicates).
    const again = seedFromSplit([entry('Upper A', { routineId: 'r1' }), entry('Leg day', { templateId: 'legs' })], out, 2, asTemplate);
    assert.equal(again.length, 2);
  });
  it('a day with no template becomes an empty workout with its name; one workout per day holds', () => {
    const out = seedFromSplit([entry('Climbing!'), entry('Push'), entry('Pull'), entry('Legs')], [], 6, asTemplate);
    assert.equal(out[0]!.id, 'n-climbing');
    assert.equal(out[0]!.name, 'Climbing!');
    for (let d = 0; d < 7; d++) assert.ok(out.filter((r) => hasDay(r.days, d)).length <= 1, `day ${d}`);
    assert.equal(dayCount(plannedMask(out)), 6);
  });
  it('every listed template can be copied', () => {
    for (const t of TEMPLATES.filter((x) => !x.days && x.id !== 'rest')) assert.ok(asTemplate(entry(t.name, { templateId: t.id })), t.id);
  });
});

describe("today's training quest from the week", () => {
  it('names today after its workout, rest when none, null with no days at all', () => {
    assert.deepEqual(weekTrainingDay(W, WED), { name: 'Chest', index: 2, rest: false });
    assert.deepEqual(weekTrainingDay(W, new Date(2025, 11, 2)), { name: 'Rest', index: 1, rest: true });
    assert.equal(weekTrainingDay([{ name: 'A', days: 0 }], WED), null);
  });
  it('the week wins over the plan split for the quest title and rest days', () => {
    const quest = { id: 'train', title: 'Training', stat: 'strength', cadence: 'daily', xp: 25 } as never;
    const plan = { training: { daysPerWeek: 3, split: ['Upper', 'Lower'] }, diet: { dailyProteinG: 120 } } as never;
    const base = { workoutsBeforeToday: 0, workedOutToday: false, isDone: () => false, today: WED };
    const chest = questsForToday([quest], plan, { ...base, day: weekTrainingDay(W, WED) });
    assert.equal((chest[0] as { title: string }).title, 'Training: Chest');
    const rest = questsForToday([quest], plan, { ...base, day: weekTrainingDay(W, new Date(2025, 11, 2)) });
    assert.equal(rest.length, 0);
    // Ticked already: it stays on a rest day so earned XP never vanishes.
    assert.equal(questsForToday([quest], plan, { ...base, isDone: () => true, day: weekTrainingDay(W, new Date(2025, 11, 2)) }).length, 1);
  });
});

describe('workout targets', () => {
  it('sets stay 1 to 10', () => {
    assert.equal(bumpSets(1, -1), 1);
    assert.equal(bumpSets(3, 1), 4);
    assert.equal(bumpSets(10, 1), 10);
    assert.equal(bumpSets(0, 1), 2);
  });
  it('rep targets move as a whole and never under 1', () => {
    assert.equal(bumpReps('6–8', 1), '7–9');
    assert.equal(bumpReps('6–8', -1), '5–7');
    assert.equal(bumpReps('10 each leg', 1), '11 each leg');
    assert.equal(bumpReps('1', -1), '1');
    assert.equal(bumpReps('1–3', -1), '1–3');
    assert.equal(bumpReps('100', 1), '100');
    assert.equal(bumpReps('AMRAP', 1), 'AMRAP');
    assert.equal(bumpReps('45', 1, true), '50');
    assert.equal(bumpReps('5', -1, true), '5');
  });
  it('rest moves in 15 s steps from 0 to 10 min', () => {
    assert.equal(bumpRest(90, 1), 105);
    assert.equal(bumpRest(0, -1), 0);
    assert.equal(bumpRest(600, 1), 600);
    assert.equal(bumpRest(100, -1), 90); // an odd value snaps to the step first
    assert.equal(restLabel(0), 'None');
    assert.equal(restLabel(45), '45 s');
    assert.equal(restLabel(90), '1:30');
    assert.equal(restLabel(135), '2:15');
    assert.equal(restLabel(120), '2 min');
  });
  it('adding picked exercises skips ones already there and keeps the order picked', () => {
    const items = [newItem('back-squat', false)];
    const out = addPicked(items, ['plank', 'back-squat', 'leg-press', 'plank'], (id) => newItem(id, id === 'plank'));
    assert.deepEqual(
      out.map((i) => i.exerciseId),
      ['back-squat', 'plank', 'leg-press'],
    );
    assert.deepEqual(out[1], { exerciseId: 'plank', sets: 3, reps: '45', rest: 30 });
    assert.equal(addPicked(items, ['a', 'b', 'c'], (id) => newItem(id, false), 2).length, 2);
  });
});

describe('weights, units and totals', () => {
  it('kg typed shows back exactly', () => {
    for (const kg of [2.5, 20, 60, 62.5, 100, 142.5, 300]) assert.equal(shownWeight(toKg(kg, 'kg'), 'kg'), String(kg));
  });
  it('lb typed (whole or half pounds) shows back exactly', () => {
    for (let lb = 0.5; lb <= 1000; lb += 0.5) assert.equal(shownWeight(toKg(lb, 'lb'), 'lb'), String(lb), `${lb} lb`);
  });
  it('switching units does not change what is stored', () => {
    const kg = toKg(135, 'lb');
    assert.ok(Math.abs(kg - 135 * KG_PER_LB) < 0.001);
    assert.equal(shownWeight(kg, 'kg'), '61.24');
    assert.equal(shownWeight(60, 'lb'), '132.5');
    assert.equal(toKg(0, 'kg'), 0);
    assert.equal(toKg(-5, 'lb'), 0);
    assert.equal(toKg(Number.NaN, 'kg'), 0);
  });
  it('volume counts work sets only: weight × reps; warm-ups and bodyweight add nothing', () => {
    const squat = summarise('Back squat', [
      { kg: 40, reps: 10, warm: true },
      { kg: 60, reps: 8 },
      { kg: 62.5, reps: 8 },
      { kg: 62.5, reps: 6 },
    ]);
    assert.equal(volumeOf(squat), 60 * 8 + 62.5 * 8 + 62.5 * 6);
    assert.equal(squat.sets, 3);
    assert.equal(squat.weightKg, 62.5);
    assert.equal(squat.reps, 8);
    const pushups = summarise('Push-up', [
      { kg: 0, reps: 20 },
      { kg: 0, reps: 15 },
    ]);
    assert.equal(volumeOf(pushups), 0);
    const w = { exercises: [squat, pushups] };
    assert.equal(workoutVolume(w), 1355);
    assert.equal(workoutSets(w), 5);
  });
  it('a set with 0 reps is not a work set', () => {
    const e = summarise('Row', [
      { kg: 50, reps: 0 },
      { kg: 50, reps: 10 },
    ]);
    assert.equal(e.sets, 1);
    assert.equal(volumeOf(e), 500);
  });
  it('records: only a set that beats every earlier one, never on the first session', () => {
    const day = (id: string, d: string, log: { kg: number; reps: number }[]) => ({ id, day: d, at: Date.parse(d), title: 'Legs', exercises: [summarise('Back squat', log)] });
    const old = [day('a', '2025-11-24', [{ kg: 60, reps: 8 }])];
    const before = bestBefore(old, 'Back squat');
    assert.ok(isRecord({ kg: 62.5, reps: 8 }, before));
    assert.ok(!isRecord({ kg: 60, reps: 8 }, before));
    assert.ok(!isRecord({ kg: 60, reps: 8, warm: true }, null));
    assert.equal(recordGain({ kg: 62.5, reps: 8 }, before, 'kg'), '+2.5 kg');
    assert.equal(recordGain({ kg: 60, reps: 10 }, before, 'kg'), '+2 reps');
    const now = day('b', '2025-12-01', [
      { kg: 62.5, reps: 8 },
      { kg: 65, reps: 5 },
    ]);
    assert.deepEqual(Object.keys(recordsIn(now, old)), ['Back squat']);
    assert.deepEqual(recordsIn(old[0]!, []), {});
  });
  it('labels sets in the chosen unit', () => {
    assert.equal(setLabel({ kg: 61.235, reps: 8 }, 'lb'), '135 × 8');
    assert.equal(setLabel({ kg: 0, reps: 12 }, 'kg'), '12 reps');
    assert.equal(setLabel({ kg: 0, reps: 45 }, 'kg', 'time'), '45 s');
    assert.equal(setLabel(undefined, 'kg'), '—');
  });
});
