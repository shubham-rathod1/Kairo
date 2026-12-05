// Run with `pnpm test` (node --test). Logging the same thing again the same day counts on the first row.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mealAtQty, qtyOf, repeatMeal, repeatTxn, txnAtQty, withQty } from '../src/lib/repeat.ts';

const day = '2026-12-05';
const meal = (over = {}) => ({ id: 'm1', day, name: 'Coffee', proteinG: 1, calories: 40, ...over });
const txn = (over = {}) => ({ id: 't1', day, type: 'expense' as const, amount: 50, category: 'Food', note: 'Coffee', ...over });

describe('repeat meals', () => {
  it('finds today\'s same meal by name and per-serving numbers', () => {
    assert.equal(repeatMeal([meal()], { name: ' coffee ', proteinG: 1, calories: 40 }, day)?.id, 'm1');
    // Already ×2: the per-serving numbers still match.
    assert.equal(repeatMeal([meal({ qty: 2, proteinG: 2, calories: 80 })], { name: 'Coffee', proteinG: 1, calories: 40 }, day)?.id, 'm1');
  });

  it('keeps different portions, other days and deleted rows apart', () => {
    assert.equal(repeatMeal([meal()], { name: 'Coffee', proteinG: 1, calories: 120 }, day), undefined);
    assert.equal(repeatMeal([meal({ day: '2026-12-04' })], { name: 'Coffee', proteinG: 1, calories: 40 }, day), undefined);
    assert.equal(repeatMeal([meal({ deleted: true })], { name: 'Coffee', proteinG: 1, calories: 40 }, day), undefined);
  });

  it('scales the totals with the count', () => {
    assert.deepEqual(mealAtQty(meal(), 2), { qty: 2, proteinG: 2, calories: 80 });
    assert.deepEqual(mealAtQty(meal({ qty: 3, proteinG: 30, calories: 300 }), 1), { qty: 1, proteinG: 10, calories: 100 });
    assert.equal(mealAtQty(meal(), 0).qty, 1);
  });
});

describe('repeat money', () => {
  it('finds the same expense today, never a bill payment', () => {
    assert.equal(repeatTxn([txn()], { type: 'expense', amount: 50, category: 'food', note: 'coffee' }, day)?.id, 't1');
    assert.equal(repeatTxn([txn({ qty: 2, amount: 100 })], { type: 'expense', amount: 50, category: 'Food', note: 'Coffee' }, day)?.id, 't1');
    assert.equal(repeatTxn([txn({ billId: 'b1' })], { type: 'expense', amount: 50, category: 'Food', note: 'Coffee' }, day), undefined);
    assert.equal(repeatTxn([txn()], { type: 'expense', amount: 50, category: 'Food', note: 'Coffee', billId: 'b1' }, day), undefined);
    assert.equal(repeatTxn([txn()], { type: 'expense', amount: 60, category: 'Food', note: 'Coffee' }, day), undefined);
    assert.equal(repeatTxn([txn()], { type: 'income', amount: 50, category: 'Food', note: 'Coffee' }, day), undefined);
    assert.equal(repeatTxn([txn()], { type: 'expense', amount: 50, category: 'Food' }, day), undefined);
  });

  it('scales the amount with the count', () => {
    assert.deepEqual(txnAtQty(txn(), 3), { qty: 3, amount: 150 });
    assert.deepEqual(txnAtQty(txn({ qty: 3, amount: 100 }), 2), { qty: 2, amount: 66.67 });
  });

  it('labels counts', () => {
    assert.equal(withQty('Coffee', {}), 'Coffee');
    assert.equal(withQty('Coffee', { qty: 2 }), 'Coffee ×2');
    assert.equal(qtyOf({ qty: 0 }), 1);
  });
});
