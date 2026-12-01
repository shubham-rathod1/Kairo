// Run with `pnpm test` (node --test). Covers saving logged items and ranking them for quick picks.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { capItems, foodChanged, itemKey, itemScore, lastCategoryFor, mergeLibrary, moneyKey, rankItems, searchItems, upsertItem, type SavedFood, type SavedMoney } from '../src/lib/items.ts';

const DAY = 86_400_000;
const now = Date.UTC(2026, 10, 28, 12);

describe('upsert', () => {
  it('adds a new food keyed by its normalised name', () => {
    const t = upsertItem<SavedFood>({}, { name: 'Paneer tikka', calories: 300, proteinG: 22 }, itemKey('  Paneer   TIKKA '), now);
    assert.deepEqual(Object.keys(t), ['paneer tikka']);
    assert.deepEqual(t['paneer tikka'], { key: 'paneer tikka', name: 'Paneer tikka', calories: 300, proteinG: 22, uses: 1, lastUsed: now });
  });

  it('counts another use and takes the new values', () => {
    let t = upsertItem<SavedFood>({}, { name: 'Oats', calories: 300, proteinG: 10 }, 'oats', now - DAY);
    t = upsertItem(t, { name: 'Oats', calories: 350, proteinG: 12 }, 'oats', now);
    assert.equal(t.oats!.uses, 2);
    assert.equal(t.oats!.calories, 350);
    assert.equal(t.oats!.lastUsed, now);
  });

  it('keeps the saved values when asked, but still counts the use', () => {
    let t = upsertItem<SavedFood>({}, { name: 'Oats', calories: 300, proteinG: 10 }, 'oats', now - DAY);
    t = upsertItem(t, { name: 'Oats', calories: 500, proteinG: 20 }, 'oats', now, { keepValues: true });
    assert.equal(t.oats!.calories, 300);
    assert.equal(t.oats!.uses, 2);
    assert.equal(foodChanged(t.oats, 500, 20), true);
    assert.equal(foodChanged(t.oats, 300, 10), false);
  });

  it('ignores an empty name', () => {
    const t = {};
    assert.equal(upsertItem<SavedFood>(t, { name: ' ', calories: 1, proteinG: 1 }, itemKey(' '), now), t);
  });

  it('keys money by type, note and category', () => {
    assert.equal(moneyKey({ type: 'expense', note: ' Rent ', category: 'Housing' }), 'expense|rent|housing');
  });
});

describe('ranking', () => {
  const item = (key: string, uses: number, daysAgo: number) => ({ key, uses, lastUsed: now - daysAgo * DAY });

  it('puts something used today ahead of something used often a month ago', () => {
    assert.deepEqual(rankItems([item('old', 20, 30), item('today', 1, 0)], now).map((i) => i.key), ['today', 'old']);
  });

  it('puts the more used one first when both are recent', () => {
    assert.deepEqual(rankItems([item('once', 1, 1), item('often', 8, 1)], now).map((i) => i.key), ['often', 'once']);
  });

  it('lets a daily habit beat a one-off from yesterday', () => {
    assert.ok(itemScore(item('daily', 30, 2), now) > itemScore(item('oneoff', 1, 1), now));
  });

  it('breaks ties by recency', () => {
    assert.deepEqual(rankItems([item('a', 2, 3), { key: 'b', uses: 2, lastUsed: now - 3 * DAY + 1 }], now).map((i) => i.key), ['b', 'a']);
  });

  it('caps the table, dropping the weakest', () => {
    const t = Object.fromEntries([item('a', 1, 60), item('b', 5, 1), item('c', 1, 0)].map((i) => [i.key, i]));
    assert.deepEqual(Object.keys(capItems(t, 2, now)).sort(), ['b', 'c']);
  });

  it('searches every word, best first', () => {
    const foods = [
      { key: 'chicken curry', name: 'Chicken curry', uses: 1, lastUsed: now - 20 * DAY },
      { key: 'chicken breast 150 g', name: 'Chicken breast 150 g', uses: 6, lastUsed: now },
      { key: 'paneer', name: 'Paneer', uses: 9, lastUsed: now },
    ];
    assert.deepEqual(searchItems(foods, 'chick', (f) => f.name, now).map((f) => f.key), ['chicken breast 150 g', 'chicken curry']);
    assert.deepEqual(searchItems(foods, 'breast chicken', (f) => f.name, now).map((f) => f.key), ['chicken breast 150 g']);
    assert.equal(searchItems(foods, '', (f) => f.name, now).length, 3);
  });

  it('forgives case, spelling mistakes and missing letters', () => {
    const foods = [
      { key: 'chicken curry', name: 'Chicken curry', uses: 1, lastUsed: now - 20 * DAY },
      { key: 'paneer tikka', name: 'Paneer tikka', uses: 9, lastUsed: now },
      { key: 'rice', name: 'Rice', uses: 2, lastUsed: now },
    ];
    const find = (q: string) => searchItems(foods, q, (f) => f.name, now).map((f) => f.key);
    assert.deepEqual(find('CHIKEN'), ['chicken curry']);
    assert.deepEqual(find('panner tika'), ['paneer tikka']);
    assert.deepEqual(find('pnr'), ['paneer tikka']);
    assert.deepEqual(find('ric'), ['rice']);
    assert.deepEqual(find('pizza'), []);
  });

  it('puts a word that starts with the query above a near spelling', () => {
    const items = [
      { key: 'rent', name: 'Rent', uses: 1, lastUsed: now - 30 * DAY },
      { key: 'red bull', name: 'Red bull', uses: 9, lastUsed: now },
    ];
    assert.deepEqual(searchItems(items, 'ren', (f) => f.name, now).map((f) => f.key), ['rent', 'red bull']);
  });
});

describe('money', () => {
  it('remembers the last category used with a note', () => {
    const money: SavedMoney[] = [
      { key: 'a', type: 'expense', note: 'Rent', category: 'Bills', amount: 15000, uses: 3, lastUsed: now - 40 * DAY },
      { key: 'b', type: 'expense', note: 'rent', category: 'Housing', amount: 15000, uses: 1, lastUsed: now - DAY },
    ];
    assert.equal(lastCategoryFor(money, 'expense', ' RENT'), 'Housing');
    assert.equal(lastCategoryFor(money, 'income', 'Rent'), null);
    assert.equal(lastCategoryFor(money, 'expense', ''), null);
  });
});

describe('mergeLibrary', () => {
  const food = (name: string, uses = 1, lastUsed = now): SavedFood => ({ key: itemKey(name), name, calories: 100, proteinG: 10, uses, lastUsed });
  it('keeps a meal saved offline when another phone sends its library', () => {
    const local = { foods: { dal: food('Dal'), poha: food('Poha') }, exercises: {}, money: {} };
    const remote = { foods: { dal: food('Dal', 4), oats: food('Oats') } };
    const m = mergeLibrary(local, remote, ['foods|poha'], []);
    assert.deepEqual(Object.keys(m.foods).sort(), ['dal', 'oats', 'poha']);
    assert.equal(m.foods.dal!.uses, 4);
  });
  it('an item changed here keeps its new numbers, one deleted here stays deleted', () => {
    const local = { foods: { dal: { ...food('Dal'), proteinG: 18 } }, exercises: {}, money: {} };
    const remote = { foods: { dal: food('Dal', 3), oats: food('Oats') } };
    const m = mergeLibrary(local, remote, ['foods|dal'], ['foods|oats']);
    assert.equal(m.foods.dal!.proteinG, 18);
    assert.equal(m.foods.dal!.uses, 3);
    assert.equal(m.foods.oats, undefined);
  });
});

describe('quick pick order', () => {
  it('shows new items first, then the dragged ones in their order', async () => {
    const { orderItems } = await import('../src/lib/items.ts');
    const items = [
      { key: 'a', uses: 1, lastUsed: now, pos: 1 },
      { key: 'b', uses: 9, lastUsed: now, pos: 0 },
      { key: 'new', uses: 1, lastUsed: now },
    ];
    assert.deepEqual(orderItems(items, now).map((i) => i.key), ['new', 'b', 'a']);
  });
});
