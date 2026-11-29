/**
 * "My items": foods, exercises and money entries the user has logged before, so next time it is one tap.
 * Pure and import-free so it runs under `node --test` (see test/items.test.ts).
 */

type Usage = { key: string; uses: number; lastUsed: number };
export type SavedFood = Usage & { name: string; calories: number; proteinG: number };
export type SavedExercise = Usage & { name: string; sets: number; reps: number; weightKg: number };
export type SavedMoney = Usage & { type: 'expense' | 'income'; note: string; category: string; amount: number };

export type Library = {
  foods: Record<string, SavedFood>;
  exercises: Record<string, SavedExercise>;
  money: Record<string, SavedMoney>;
};
export type ItemKind = keyof Library;

export const emptyLibrary = (): Library => ({ foods: {}, exercises: {}, money: {} });

/** Most items kept per kind; the least used and oldest make room. */
export const ITEM_CAPS: Record<ItemKind, number> = { foods: 150, exercises: 100, money: 60 };

/** "  Paneer  Tikka " and "paneer tikka" are the same item. */
export const itemKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');
export const moneyKey = (m: Pick<SavedMoney, 'type' | 'note' | 'category'>) => `${m.type}|${itemKey(m.note)}|${itemKey(m.category)}`;

const DAY = 86_400_000;

/**
 * Recency and frequency together: something used today beats something used often a month ago,
 * and among equally recent items the more used one wins. Recency halves about every week.
 */
export function itemScore(item: Pick<Usage, 'uses' | 'lastUsed'>, now: number): number {
  const ageDays = Math.max(0, (now - item.lastUsed) / DAY);
  return Math.log2(1 + item.uses) + 4 * Math.pow(0.5, ageDays / 7);
}

/** Best first. Ties go to the most recent. */
export function rankItems<T extends Usage>(items: T[], now: number): T[] {
  return [...items].sort((a, b) => itemScore(b, now) - itemScore(a, now) || b.lastUsed - a.lastUsed);
}

/**
 * Record a use: a new item is added, a known one counts one more use. `keepValues` keeps the saved
 * numbers (the user changed them for this one log but did not ask to update the saved item).
 */
export function upsertItem<T extends Usage>(table: Record<string, T>, data: Omit<T, keyof Usage>, key: string, now: number, opts: { keepValues?: boolean; cap?: number } = {}): Record<string, T> {
  if (!key) return table;
  const cur = table[key];
  const row = { ...(cur && opts.keepValues ? cur : { ...cur, ...data }), key, uses: (cur?.uses ?? 0) + 1, lastUsed: now } as T;
  const next = { ...table, [key]: row };
  return opts.cap ? capItems(next, opts.cap, now) : next;
}

/** Keep the best `cap` items. */
export function capItems<T extends Usage>(table: Record<string, T>, cap: number, now: number): Record<string, T> {
  const rows = Object.values(table);
  if (rows.length <= cap) return table;
  return Object.fromEntries(rankItems(rows, now).slice(0, cap).map((r) => [r.key, r]));
}

/** Items whose label contains every word of the query, best first. */
export function searchItems<T extends Usage>(items: T[], query: string, label: (t: T) => string, now: number): T[] {
  const words = itemKey(query).split(' ').filter(Boolean);
  const hits = words.length ? items.filter((t) => words.every((w) => itemKey(label(t)).includes(w))) : items;
  return rankItems(hits, now);
}

/** The category last used with this note ("Rent" -> "Housing"), or null. */
export function lastCategoryFor(money: SavedMoney[], type: SavedMoney['type'], note: string): string | null {
  const key = itemKey(note);
  if (!key) return null;
  const hit = money.filter((m) => m.type === type && itemKey(m.note) === key).sort((a, b) => b.lastUsed - a.lastUsed)[0];
  return hit?.category ?? null;
}

/** Whether logged values differ from the saved item (offer "Update saved item"). */
export const foodChanged = (saved: Pick<SavedFood, 'calories' | 'proteinG'> | undefined, calories: number, proteinG: number) =>
  !!saved && (saved.calories !== calories || saved.proteinG !== proteinG);

/**
 * Another phone's library arrives while this phone has unsynced item changes: keep both. A key this
 * phone changed wins (with the higher use count), a key it deleted stays deleted, everything else
 * comes from the other phone.
 */
export function mergeLibrary(local: Library, remote: Partial<Library>, changed: string[], removed: string[]): Library {
  const out = emptyLibrary();
  for (const kind of ['foods', 'exercises', 'money'] as const) {
    const merged: Record<string, Usage> = { ...(remote[kind] ?? {}) };
    for (const [key, item] of Object.entries(local[kind] as Record<string, Usage>)) {
      const theirs = merged[key];
      if (changed.includes(`${kind}|${key}`) || !theirs) merged[key] = theirs ? { ...item, uses: Math.max(item.uses, theirs.uses), lastUsed: Math.max(item.lastUsed, theirs.lastUsed) } : item;
    }
    for (const r of removed) if (r.startsWith(`${kind}|`)) delete merged[r.slice(kind.length + 1)];
    (out as Record<ItemKind, Record<string, Usage>>)[kind] = merged;
  }
  return out;
}
