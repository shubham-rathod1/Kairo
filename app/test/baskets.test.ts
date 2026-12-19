// Run with `pnpm test` (node --test). Baskets ("Trip", "Freelance") are only a tag on entries: these tests
// check their totals, and that the budget maths gives exactly the same numbers with or without them.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { basketOf, basketTotals, categoryTotals, monthSummary, sameBasket, spendingBasis } from '../src/lib/ledger.ts';
import { planTxn, repeatTxn } from '../src/lib/repeat.ts';

type Txn = { id: string; day: string; at: number; type: 'expense' | 'income'; amount: number; category: string; note?: string; qty?: number; basketId?: string };
type Basket = { id: string; name: string; type: 'expense' | 'income'; at: number };

const txn = (id: string, over: Partial<Txn> = {}): Txn => ({ id, day: '2026-12-10', at: 1, type: 'expense', amount: 100, category: 'Food', ...over });
const trip: Basket = { id: 'trip', name: 'Goa trip', type: 'expense', at: 10 };
const wedding: Basket = { id: 'wed', name: 'Wedding', type: 'expense', at: 20 };
const freelance: Basket = { id: 'free', name: 'Freelance', type: 'income', at: 5 };

const rows: Txn[] = [
  txn('a', { amount: 1200, category: 'Transport', basketId: 'trip', at: 3 }),
  txn('b', { amount: 450.5, category: 'Food', basketId: 'trip', at: 4 }),
  txn('c', { amount: 800, category: 'Food', basketId: 'trip', day: '2026-11-28', at: 2 }), // last month
  txn('d', { amount: 300, category: 'Groceries', at: 5 }), // no basket
  txn('e', { type: 'income', amount: 5000, category: 'Freelance', basketId: 'free', at: 6 }),
  txn('f', { type: 'income', amount: 2500, category: 'Freelance', basketId: 'free', day: '2026-11-15', at: 1 }),
  txn('g', { amount: 999, category: 'Shopping', basketId: 'gone', at: 7 }), // its basket was deleted
];

describe('basket totals', () => {
  const totals = basketTotals([trip, wedding, freelance], rows, '2026-12');
  const of = (id: string) => totals.find((t) => t.basket.id === id)!;

  it('adds up every entry in the basket, all time and this month', () => {
    assert.equal(of('trip').total, 2450.5);
    assert.equal(of('trip').thisMonth, 1650.5);
    assert.equal(of('trip').count, 3);
    assert.deepEqual(of('trip').rows.map((r) => r.id), ['b', 'a', 'c']);
  });

  it('works the same for income baskets', () => {
    assert.equal(of('free').total, 7500);
    assert.equal(of('free').thisMonth, 5000);
    assert.equal(of('free').count, 2);
  });

  it('an empty basket is zero, and newest basket comes first', () => {
    assert.equal(of('wed').total, 0);
    assert.equal(of('wed').count, 0);
    assert.deepEqual(totals.map((t) => t.basket.id), ['wed', 'trip', 'free']);
  });

  it('only counts entries of the basket type (a spend switched to income leaves a spend basket)', () => {
    const t = basketTotals([trip], [txn('x', { basketId: 'trip', amount: 50 }), txn('y', { type: 'income', basketId: 'trip', amount: 70 })], '2026-12');
    assert.equal(t[0]!.total, 50);
  });

  it('keeps paise and cents exact', () => {
    const t = basketTotals([trip], [txn('x', { basketId: 'trip', amount: 0.1 }), txn('y', { basketId: 'trip', amount: 0.2 })], '2026-12');
    assert.equal(t[0]!.total, 0.3);
  });
});

describe('baskets never change the budget', () => {
  const untagged = rows.map(({ basketId: _b, ...r }) => r);

  it('month spend, income, budget and left are identical with and without baskets', () => {
    const opts = { bills: 5000, addIncome: true };
    const withB = monthSummary(rows, '2026-12', 60000, 12000, 1, opts);
    const without = monthSummary(untagged, '2026-12', 60000, 12000, 1, opts);
    for (const k of ['spent', 'extraIncome', 'budget', 'left', 'expenses'] as const) assert.equal(withB[k], without[k], k);
    assert.equal(withB.spent, 1200 + 450.5 + 300 + 999);
  });

  it('category totals and the spending check basis are identical too', () => {
    assert.deepEqual(categoryTotals(rows), categoryTotals(untagged));
    assert.equal(spendingBasis({ income: 60000, saveTarget: 12000, txns: rows }), spendingBasis({ income: 60000, saveTarget: 12000, txns: untagged }));
  });

  it('deleting a basket leaves its entries in the month (they are just in no basket)', () => {
    const before = monthSummary(rows, '2026-12', 60000, 12000);
    const after = basketTotals([wedding, freelance], rows, '2026-12'); // trip deleted
    assert.equal(after.some((t) => t.basket.id === 'trip'), false);
    assert.equal(monthSummary(rows, '2026-12', 60000, 12000).left, before.left);
    assert.equal(basketOf([wedding, freelance], rows[0]!), null);
  });
});

describe('which basket an entry is in', () => {
  it('finds a live basket of the same type, else none', () => {
    assert.equal(basketOf([trip], rows[0]!)?.name, 'Goa trip');
    assert.equal(basketOf([trip], rows[3]!), null);
    assert.equal(basketOf([trip], rows[6]!), null);
    assert.equal(basketOf([trip], { type: 'income', basketId: 'trip' }), null);
  });

  it('a name used again (any case or spacing) is the same basket, per type', () => {
    assert.equal(sameBasket([trip, freelance], '  goa   TRIP ', 'expense')?.id, 'trip');
    assert.equal(sameBasket([trip, freelance], 'Goa trip', 'income'), undefined);
    assert.equal(sameBasket([trip], '   ', 'expense'), undefined);
  });
});

describe('the repeat rule with baskets', () => {
  const today = '2026-12-10';
  const coffee = txn('k', { amount: 120, note: 'Coffee', basketId: 'trip' });

  it('the same thing again in the same basket counts on its row', () => {
    const plan = planTxn([coffee], { type: 'expense', amount: 120, category: 'Food', note: 'Coffee', basketId: 'trip' }, today);
    assert.equal(plan.kind, 'count');
  });

  it('the same thing in another basket or in none is its own row, so no basket total moves', () => {
    assert.equal(repeatTxn([coffee], { type: 'expense', amount: 120, category: 'Food', note: 'Coffee' }, today), undefined);
    assert.equal(repeatTxn([coffee], { type: 'expense', amount: 120, category: 'Food', note: 'Coffee', basketId: 'wed' }, today), undefined);
    const plan = planTxn([coffee], { type: 'expense', amount: 120, category: 'Food', note: 'Coffee', basketId: 'wed' }, today);
    assert.equal(plan.kind, 'new');
    assert.equal(plan.kind === 'new' && plan.data.basketId, 'wed');
  });

  it('entries without baskets still count together as before', () => {
    const plain = txn('p', { amount: 120, note: 'Coffee' });
    assert.equal(planTxn([plain], { type: 'expense', amount: 120, category: 'Food', note: 'Coffee' }, today).kind, 'count');
  });
});
