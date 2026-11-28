// Run with `pnpm test` (node --test). Covers the maths behind editing and deleting logged entries.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { categoryTotals, deletedRow, editedRow, mergeRemote, monthShare, monthSummary, spendingBasis, startDay } from '../src/lib/ledger.ts';

type Txn = { id: string; day: string; at: number; type: 'expense' | 'income'; amount: number; category: string; note?: string; updatedAt: number; deleted: boolean; dirty: boolean };

const txn = (id: string, over: Partial<Txn> = {}): Txn => ({ id, day: '2026-11-10', at: 1, type: 'expense', amount: 100, category: 'Food', updatedAt: 1000, deleted: false, dirty: false, ...over });
const visible = (rows: Txn[]) => rows.filter((r) => !r.deleted);

describe('editing a money entry', () => {
  it('keeps id, day and time, takes the new fields and syncs as newer', () => {
    const row = txn('a', { note: 'lunch' });
    const edited = editedRow(row, { amount: 250, category: 'Fun', note: undefined }, 5000);
    assert.equal(edited.id, 'a');
    assert.equal(edited.day, row.day);
    assert.equal(edited.at, row.at);
    assert.equal(edited.amount, 250);
    assert.equal(edited.category, 'Fun');
    assert.equal(JSON.parse(JSON.stringify(edited)).note, undefined);
    assert.equal(edited.dirty, true);
    assert.equal(edited.updatedAt, 5000);
  });

  it('always moves updatedAt forward, even with a clock behind the last write', () => {
    const row = txn('a', { updatedAt: 9000 });
    assert.equal(editedRow(row, { amount: 1 }, 100).updatedAt, 9001);
    assert.equal(deletedRow(row, 100).updatedAt, 9001);
  });

  it('moves the budget and left-to-spend', () => {
    const before = [txn('a', { amount: 1000 }), txn('b', { amount: 500, category: 'Bills' })];
    const s1 = monthSummary(visible(before), '2026-11', 40000, 8000);
    assert.equal(s1.spent, 1500);
    assert.equal(s1.left, 32000 - 1500);

    const after = [editedRow(before[0]!, { amount: 200 }, 2000), before[1]!];
    const s2 = monthSummary(visible(after), '2026-11', 40000, 8000);
    assert.equal(s2.spent, 700);
    assert.equal(s2.left, 32000 - 700);
  });

  it('switching an expense to income raises the budget instead of the spend', () => {
    const rows = [editedRow(txn('a', { amount: 3000 }), { type: 'income', category: 'Gift' }, 2000)];
    const s = monthSummary(visible(rows), '2026-11', 40000, 8000);
    assert.equal(s.spent, 0);
    assert.equal(s.extraIncome, 3000);
    assert.equal(s.budget, 35000);
  });
});

describe('deleting a money entry', () => {
  it('leaves a tombstone for sync and drops out of every total', () => {
    const rows = [txn('a', { amount: 1000 }), txn('b', { amount: 500 })];
    const gone = deletedRow(rows[0]!, 3000);
    assert.equal(gone.deleted, true);
    assert.equal(gone.dirty, true);
    const s = monthSummary(visible([gone, rows[1]!]), '2026-11', 40000, 8000);
    assert.equal(s.spent, 500);
    assert.deepEqual(categoryTotals(visible([gone, rows[1]!])), [{ name: 'Food', total: 500, count: 1 }]);
  });

  it('only counts this month', () => {
    const s = monthSummary([txn('a'), txn('b', { day: '2026-10-31' })], '2026-11', 0, 0);
    assert.equal(s.inMonth.length, 1);
  });
});

describe('spending check basis', () => {
  const base = { income: 40000, saveTarget: 8000 };
  it('stays the same when nothing changed, whatever the order', () => {
    const a = [txn('a'), txn('b', { category: 'Bills', amount: 300 })];
    assert.equal(spendingBasis({ ...base, txns: a }), spendingBasis({ ...base, txns: [...a].reverse() }));
  });

  it('changes after an edit or a delete, so the old read is marked out of date', () => {
    const a = [txn('a'), txn('b', { category: 'Bills', amount: 300 })];
    const before = spendingBasis({ ...base, txns: a });
    assert.notEqual(spendingBasis({ ...base, txns: [editedRow(a[0]!, { amount: 101 }, 2000), a[1]!] }), before);
    assert.notEqual(spendingBasis({ ...base, txns: visible([deletedRow(a[0]!, 2000), a[1]!]) }), before);
    assert.notEqual(spendingBasis({ ...base, txns: [editedRow(a[0]!, { category: 'Fun' }, 2000), a[1]!] }), before);
  });
});

describe('first month budget', () => {
  it('starts on the earliest known date, else today', () => {
    assert.equal(startDay(['2026-11-21', null, '2026-11-18', undefined], '2026-11-28'), '2026-11-18');
    assert.equal(startDay([null, undefined], '2026-11-28'), '2026-11-28');
  });

  it('pro-rates only the month the user joined', () => {
    assert.equal(monthShare('2026-11', '2026-11-21'), 10 / 30);
    assert.equal(monthShare('2026-11', '2026-11-01'), 1);
    assert.equal(monthShare('2026-12', '2026-11-21'), 1);
  });

  it('scales income minus saving, and adds income logged this month in full', () => {
    const s = monthSummary([txn('a', { amount: 1000 }), txn('b', { type: 'income', amount: 500, category: 'Gift' })], '2026-11', 40000, 10000, 10 / 30);
    assert.equal(s.budget, 10500);
    assert.equal(s.left, 9500);
    assert.equal(s.expenses, 1);
  });
});

describe('money entries survive sync and deletes (regression: "clearing an expense also cleared income")', () => {
  const table = () => ({ e: txn('e', { amount: 250 }), i: txn('i', { type: 'income' as const, amount: 5000, category: 'Salary' }) });

  it('deleting the expense leaves the income in the list and in the month', () => {
    const t = table();
    const after = { ...t, e: deletedRow(t.e, 2000) };
    const rows = visible(Object.values(after));
    assert.deepEqual(rows.map((r) => r.id), ['i']);
    const s = monthSummary(rows, '2026-11', 40000, 8000);
    assert.equal(s.extraIncome, 5000);
    assert.equal(s.spent, 0);
  });

  it('a pulled tombstone for the expense only touches that id', () => {
    const after = mergeRemote(table(), 'e', {}, 3000, true);
    assert.equal(after.e!.deleted, true);
    assert.equal(after.i!.deleted, false);
    assert.equal(after.i!.amount, 5000);
  });

  it('a newer local edit is not overwritten by an older server copy', () => {
    const t = table();
    const edited = { ...t, i: editedRow(t.i, { amount: 6000 }, 5000) };
    const after = mergeRemote(edited, 'i', { ...t.i, amount: 5000 }, 1000, false);
    assert.equal(after.i!.amount, 6000);
    assert.equal(after.i!.dirty, true);
  });
});
