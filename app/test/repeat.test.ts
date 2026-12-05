// Run with `pnpm test` (node --test). The repeat-log rule: logging the same thing again the same day
// counts on the first row ("Coffee ×2"), never a second row, whichever way it was logged.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { mealAtQty, mealPlus, planMeal, planTxn, qtyOf, repeatMeal, repeatTxn, sameKey, txnAtQty, txnPlus, withQty } from '../src/lib/repeat.ts';

const day = '2026-12-05';
const meal = (over = {}) => ({ id: 'm1', day, name: 'Coffee', proteinG: 1, calories: 40, ...over });
const txn = (over = {}) => ({ id: 't1', day, type: 'expense' as const, amount: 50, category: 'Food', note: 'Coffee', ...over });

describe('same item names', () => {
  it('ignores case, spacing, punctuation and plurals', () => {
    for (const [a, b] of [
      ['Boiled Eggs', ' boiled  egg '],
      ['boiled-egg.', 'Boiled egg'],
      ['Berries', 'berry'],
      ['Tomatoes', 'tomato'],
      ['Cookies', 'cookie'],
      ['Sandwiches', 'sandwich'],
      ['Glasses of milk', 'glass of milk'],
      ['French fries', 'french fry'],
      ['Crème brûlée', 'creme brulee'],
      ['Quiches', 'quiche'],
    ])
      assert.equal(sameKey(a), sameKey(b), `${a} = ${b}`);
  });

  it('keeps different foods apart', () => {
    assert.notEqual(sameKey('Hummus'), sameKey('Hum'));
    assert.notEqual(sameKey('Rice'), sameKey('Rice bowl'));
    assert.notEqual(sameKey('2 eggs'), sameKey('3 eggs'));
    assert.equal(sameKey('  '), '');
  });
});

describe('repeat meals', () => {
  it('finds today\'s same meal by name, whatever its numbers', () => {
    assert.equal(repeatMeal([meal()], { name: ' coffee ' }, day)?.id, 'm1');
    assert.equal(repeatMeal([meal({ qty: 2, proteinG: 2, calories: 80 })], { name: 'Coffees' }, day)?.id, 'm1');
  });

  it('keeps other days, deleted rows and the row being edited apart', () => {
    assert.equal(repeatMeal([meal({ day: '2026-12-04' })], { name: 'Coffee' }, day), undefined);
    assert.equal(repeatMeal([meal({ deleted: true })], { name: 'Coffee' }, day), undefined);
    assert.equal(repeatMeal([meal()], { name: 'Coffee' }, day, 'm1'), undefined);
    assert.equal(repeatMeal([meal()], { name: ' ' }, day), undefined);
  });

  it('scales the totals with the count', () => {
    assert.deepEqual(mealAtQty(meal(), 2), { qty: 2, proteinG: 2, calories: 80 });
    assert.deepEqual(mealAtQty(meal({ qty: 3, proteinG: 30, calories: 300 }), 1), { qty: 1, proteinG: 10, calories: 100 });
    assert.equal(mealAtQty(meal(), 0).qty, 1);
  });

  it('adds the new numbers to the totals', () => {
    assert.deepEqual(mealPlus(meal(), { proteinG: 1, calories: 40 }), { qty: 2, proteinG: 2, calories: 80 });
    // Kairo's estimate came out a little different the second time: the totals still add up.
    assert.deepEqual(mealPlus(meal({ name: 'Eggs', proteinG: 12, calories: 140 }), { proteinG: 13, calories: 155 }, 2), { qty: 3, proteinG: 38, calories: 450 });
  });
});

describe('every way of logging a meal counts on the same row', () => {
  const rows = [meal({ name: 'Boiled eggs', proteinG: 12, calories: 140 })];
  // Log meal screen (with a Servings count), Quick Picks (fills the same form), Kairo chat (an AI estimate).
  const paths = {
    'Log meal, 2 servings': { each: { name: 'Boiled eggs', proteinG: 12, calories: 140 }, servings: 2 },
    'Quick Pick': { each: { name: 'boiled eggs', proteinG: 12, calories: 140 }, servings: 1 },
    'Kairo chat, other estimate and singular': { each: { name: 'Boiled Egg', proteinG: 6, calories: 78 }, servings: 1 },
  };
  for (const [path, p] of Object.entries(paths))
    it(path, () => {
      const plan = planMeal(rows, p.each, day, p.servings);
      assert.equal(plan.kind, 'count');
      if (plan.kind === 'count') {
        assert.equal(plan.row.id, 'm1');
        assert.equal(plan.patch.qty, 1 + p.servings);
        assert.equal(plan.patch.proteinG, 12 + p.each.proteinG * p.servings);
      }
    });

  it('a new meal is a new row with totals', () => {
    assert.deepEqual(planMeal(rows, { name: 'Oats', proteinG: 5, calories: 150 }, day, 2), { kind: 'new', data: { name: 'Oats', proteinG: 10, calories: 300, qty: 2 } });
    assert.deepEqual(planMeal(rows, { name: ' Oats ', proteinG: 5, calories: 150 }, day), { kind: 'new', data: { name: 'Oats', proteinG: 5, calories: 150 } });
  });

  it('an edit renamed to another meal that day joins it', () => {
    const two = [...rows, meal({ id: 'm2', name: 'Egg' })];
    const plan = planMeal(two, { name: 'boiled egg', proteinG: 6, calories: 70 }, day, 1, 'm2');
    assert.equal(plan.kind === 'count' && plan.row.id, 'm1');
  });
});

describe('repeat money', () => {
  it('finds the same entry today by its note, never a bill payment', () => {
    assert.equal(repeatTxn([txn()], { type: 'expense', amount: 50, category: 'food', note: 'coffees' }, day)?.id, 't1');
    // A note names the item: a coffee at another price is still "Coffee ×2".
    assert.equal(repeatTxn([txn()], { type: 'expense', amount: 60, category: 'Food', note: 'Coffee' }, day)?.id, 't1');
    assert.equal(repeatTxn([txn({ billId: 'b1' })], { type: 'expense', amount: 50, category: 'Food', note: 'Coffee' }, day), undefined);
    assert.equal(repeatTxn([txn()], { type: 'expense', amount: 50, category: 'Food', note: 'Coffee', billId: 'b1' }, day), undefined);
    assert.equal(repeatTxn([txn()], { type: 'income', amount: 50, category: 'Food', note: 'Coffee' }, day), undefined);
    assert.equal(repeatTxn([txn()], { type: 'expense', amount: 50, category: 'Food' }, day), undefined);
  });

  it('without a note, the same category and amount each', () => {
    const bare = txn({ note: undefined, qty: 2, amount: 100 });
    assert.equal(repeatTxn([bare], { type: 'expense', amount: 50, category: 'food' }, day)?.id, 't1');
    assert.equal(repeatTxn([bare], { type: 'expense', amount: 70, category: 'Food' }, day), undefined);
  });

  it('every way of logging money counts on the same row', () => {
    // Log money screen, Quick Pick, Kairo chat: all go through planTxn.
    for (const t of [
      { type: 'expense' as const, amount: 50, category: 'Food', note: 'Coffee' },
      { type: 'expense' as const, amount: 50, category: 'Food', note: ' coffee ' },
      { type: 'expense' as const, amount: 55, category: 'Drinks', note: 'Coffees' },
    ]) {
      const plan = planTxn([txn()], t, day);
      assert.equal(plan.kind, 'count');
      if (plan.kind === 'count') assert.deepEqual(plan.patch, txnPlus(txn(), t.amount));
    }
    assert.deepEqual(planTxn([txn()], { type: 'expense', amount: 9.99, category: 'Fun', note: 'Movie' }, day, 2), {
      kind: 'new',
      data: { type: 'expense', amount: 19.98, category: 'Fun', note: 'Movie', qty: 2 },
    });
  });

  it('scales the amount with the count', () => {
    assert.deepEqual(txnAtQty(txn(), 3), { qty: 3, amount: 150 });
    assert.deepEqual(txnAtQty(txn({ qty: 3, amount: 100 }), 2), { qty: 2, amount: 66.67 });
    assert.deepEqual(txnPlus(txn(), 4.5), { qty: 2, amount: 54.5 });
  });

  it('labels counts', () => {
    assert.equal(withQty('Coffee', {}), 'Coffee');
    assert.equal(withQty('Coffee', { qty: 2 }), 'Coffee ×2');
    assert.equal(qtyOf({ qty: 0 }), 1);
  });
});

describe('the rule has one door', () => {
  // A screen that adds a meal or money row itself would skip the counter. Only lib/log-entry may,
  // plus bill payments (a bill is paid once a month, never counted).
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f)) files.push(p);
    }
  };
  walk(join(import.meta.dirname, '../src'));

  it('no screen writes a new meal or entry around lib/log-entry', () => {
    const bad = files.flatMap((f) =>
      f.endsWith(join('lib', 'log-entry.ts'))
        ? []
        : readFileSync(f, 'utf8')
            .split('\n')
            .map((line, i) => ({ line, at: `${f}:${i + 1}` }))
            .filter(({ line }) => /add\(\s*'(meals|transactions)'/.test(line) && !/billPayment/.test(line))
            .map(({ at }) => at),
    );
    assert.deepEqual(bad, []);
  });
});
