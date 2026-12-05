// Run with `pnpm test` (node --test). Train: exercise library, day templates, units, last time and records.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, it } from 'node:test';

import { EXERCISES, cleanExerciseName, exerciseByName, findExercise, searchExercises } from '../src/lib/train/catalog.ts';
import { TEMPLATES, listTemplates, minutesFor, setsFor, templateForName, totalSets } from '../src/lib/train/templates.ts';
import { bestBefore, clock, isRecord, lastTime, progressOf, recordGain, recordsIn, setLabel, shownWeight, summarise, toKg, workoutVolume } from '../src/lib/train/sets.ts';

const w = (id: string, day: string, exercises: { name: string; log: { kg: number; reps: number; warm?: boolean }[] }[]) => ({ id, day, at: Date.parse(day), title: 'Leg day', exercises: exercises.map((e) => summarise(e.name, e.log)) });

describe('exercise library', () => {
  it('has unique ids and every template move exists', () => {
    assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length);
    for (const t of TEMPLATES) for (const i of t.items) assert.ok(findExercise(i.exerciseId), `${t.id}: ${i.exerciseId}`);
    for (const t of TEMPLATES) for (const d of t.days ?? []) assert.ok(TEMPLATES.some((x) => x.id === d), d);
  });
  it('searches by name, muscle and a near spelling', () => {
    assert.equal(searchExercises('bulgarian')[0]?.id, 'bulgarian-split-squat');
    assert.ok(searchExercises('', { muscle: 'Chest' }).every((e) => e.muscle === 'Chest'));
    assert.equal(searchExercises('squats')[0]?.name.toLowerCase().includes('squat'), true);
    const custom = [{ ...EXERCISES[0]!, id: 'c1', name: 'Sissy squat', custom: true }];
    assert.equal(searchExercises('sissy', { custom })[0]?.id, 'c1');
  });
  it('finds old logs by name and tidies new names', () => {
    assert.equal(exerciseByName('  bench   PRESS ')?.id, 'bench-press');
    assert.equal(cleanExerciseName('  bulgarian  split squat '), 'Bulgarian split squat');
  });
});

describe('day templates', () => {
  it('lists templates by filter, hidden ones never (the PPL plan is now Push, Pull and Legs days)', () => {
    assert.deepEqual(listTemplates('plan').map((t) => t.id), []);
    assert.ok(!listTemplates('all').some((t) => t.id === 'ppl' || t.hidden));
    for (const id of ['push', 'pull', 'legs']) assert.ok(listTemplates('gym').some((t) => t.id === id), id);
    assert.equal(listTemplates('all').length, 9);
  });
  it('changes sets by level and estimates minutes', () => {
    const squat = { exerciseId: 'back-squat', sets: 4, reps: '6–8', rest: 150 };
    assert.equal(setsFor(squat, 'beginner'), 3);
    assert.equal(setsFor(squat, 'advanced'), 5);
    assert.equal(setsFor({ ...squat, sets: 1 }, 'beginner'), 1);
    const legs = TEMPLATES.find((t) => t.id === 'legs')!;
    assert.equal(totalSets(legs.items, 'intermediate'), 20);
    assert.ok(minutesFor(legs.items, 'beginner') < minutesFor(legs.items, 'advanced'));
  });
  it("maps Kairo's suggested split names to templates", () => {
    assert.equal(templateForName('Full body A')?.id, 'full-body');
    assert.equal(templateForName('Upper')?.id, 'upper');
    assert.equal(templateForName('Walk 30 min')?.id, 'cardio');
    assert.equal(templateForName('Rest')?.id, 'rest');
    assert.equal(templateForName('Legs')?.id, 'legs');
    assert.equal(templateForName('Something else'), undefined);
  });
});

describe('sets, units and records', () => {
  it('shows kg or lb and converts typing back to kg', () => {
    assert.equal(shownWeight(82.5, 'kg'), '82.5');
    assert.equal(shownWeight(82.5, 'lb'), '182');
    assert.equal(shownWeight(toKg(185, 'lb'), 'lb'), '185');
    assert.equal(toKg(-3, 'kg'), 0);
  });
  it('summarises work sets and skips warm-ups', () => {
    const e = summarise('Back squat', [{ kg: 40, reps: 10, warm: true }, { kg: 80, reps: 8 }, { kg: 82.5, reps: 7 }]);
    assert.deepEqual([e.sets, e.weightKg, e.reps], [2, 82.5, 7]);
    assert.equal(workoutVolume({ exercises: [e] }), 80 * 8 + 82.5 * 7);
  });
  it('finds last time and calls a record only against history', () => {
    const old = [w('b', '2026-12-01', [{ name: 'Back squat', log: [{ kg: 80, reps: 8 }] }]), w('a', '2026-11-28', [{ name: 'Back squat', log: [{ kg: 75, reps: 8 }] }])];
    assert.deepEqual(lastTime(old, 'back squat')?.[0], { kg: 80, reps: 8 });
    assert.equal(lastTime(old, 'Bench press'), null);
    const before = bestBefore(old, 'Back squat');
    assert.equal(isRecord({ kg: 82.5, reps: 8 }, before), true);
    assert.equal(isRecord({ kg: 80, reps: 8 }, before), false);
    assert.equal(isRecord({ kg: 100, reps: 8 }, null), false);
    assert.equal(recordGain({ kg: 82.5, reps: 8 }, before, 'kg'), '+2.5 kg');
    assert.equal(recordGain({ kg: 80, reps: 10 }, before, 'kg'), '+2 reps');
  });
  it('treats old logs without sets as their summary', () => {
    const legacy = { id: 'x', day: '2026-11-20', at: 0, title: 'Legs', exercises: [{ name: 'Squat', sets: 3, reps: 5, weightKg: 100 }] };
    assert.equal(lastTime([legacy], 'Squat')?.length, 3);
    const now = w('n', '2026-12-04', [{ name: 'Squat', log: [{ kg: 102.5, reps: 5 }] }]);
    assert.deepEqual(Object.keys(recordsIn(now, [legacy])), ['Squat']);
  });
  it('charts the best set per session, oldest first', () => {
    const list = [w('c', '2026-12-04', [{ name: 'Bench press', log: [{ kg: 70, reps: 5 }] }]), w('b', '2026-12-01', [{ name: 'Bench press', log: [{ kg: 65, reps: 5 }, { kg: 67.5, reps: 3 }] }])];
    assert.deepEqual(progressOf(list, 'Bench press').map((p) => p.set.kg), [65, 70]);
  });
  it('labels sets and clocks', () => {
    assert.equal(setLabel({ kg: 80, reps: 8 }, 'kg'), '80 × 8');
    assert.equal(setLabel({ kg: 0, reps: 12 }, 'kg', 'reps'), '12 reps');
    assert.equal(setLabel({ kg: 0, reps: 45 }, 'kg', 'time'), '45 s');
    assert.equal(setLabel(undefined, 'kg'), '—');
    assert.equal(clock(92), '1:32');
    assert.equal(clock(3850), '1:04:10');
  });
});

describe('exercise demos', () => {
  // media.ts uses require() for bundled clips, so read it as text: every line must name a real exercise
  // and an existing file, and every clip in assets/exercises must be used.
  const src = readFileSync(new URL('../src/lib/train/media.ts', import.meta.url), 'utf8');
  const lines = [...src.matchAll(/^\s*'?([a-z0-9-]+)'?: require\('\.\.\/\.\.\/\.\.\/assets\/exercises\/([^']+)'\),$/gm)];
  const dir = new URL('../assets/exercises/', import.meta.url);
  it('maps real exercise ids to clips that exist', () => {
    assert.ok(lines.length >= 22);
    for (const [, id, file] of lines) {
      assert.ok(findExercise(id), `no exercise ${id}`);
      assert.ok(existsSync(new URL(file!, dir)), `missing ${file}`);
      assert.match(file!, /^[a-z0-9-]+\.webp$/);
    }
  });
  it('ships no unused clip and keeps clips small', () => {
    const used = new Set(lines.map((l) => l[2]));
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.webp') || f.endsWith('.gif'))) {
      assert.ok(used.has(f), `${f} is not in media.ts`);
      assert.ok(statSync(new URL(f, dir)).size < 350_000, `${f} is over 350 KB`);
    }
  });
});
