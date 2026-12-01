/**
 * "My items": foods, exercises and money entries the user has logged before, so next time it is one tap.
 * Pure and import-free so it runs under `node --test` (see test/items.test.ts).
 */

/** `pos`: where the user dragged it in Quick Picks (0 = top); items never dragged have none. */
type Usage = { key: string; uses: number; lastUsed: number; pos?: number };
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
 * The user's arrangement: items they have not placed yet (new ones) come first, best first, then the
 * ones they dragged, in their order.
 */
export function orderItems<T extends Usage>(items: T[], now: number): T[] {
  const loose = rankItems(items.filter((i) => i.pos == null), now);
  const placed = items.filter((i) => i.pos != null).sort((a, b) => a.pos! - b.pos!);
  return [...loose, ...placed];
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

/** Optimal string alignment distance (Levenshtein plus swapped neighbours), stopping early past `max`. */
export function editDistance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2]! + 1);
      cur[j] = v;
      best = Math.min(best, v);
    }
    if (best > max) return max + 1;
    prev2.splice(0, prev2.length, ...prev);
    prev = cur;
  }
  return prev[b.length]!;
}

const inOrder = (word: string, w: string) => {
  let i = 0;
  for (const ch of w) if (ch === word[i]) i++;
  return i === word.length;
};

/** Typos allowed in a typed word: none for very short words, one up to 5 letters, two beyond. */
const typos = (len: number) => (len <= 2 ? 0 : len <= 5 ? 1 : 2);

/**
 * How well one typed word matches a label (0 = not at all): a word starting with it beats one
 * containing it, which beats a near spelling ("chiken" for chicken, "panner" for paneer), which beats
 * the letters appearing in order ("pnr" for paneer).
 */
export function wordMatch(word: string, label: string, words: string[]): number {
  if (words.some((w) => w.startsWith(word))) return 4;
  if (label.includes(word)) return 3;
  const max = typos(word.length);
  if (max && words.some((w) => editDistance(word, w, max) <= max || (w.length > word.length && editDistance(word, w.slice(0, word.length), max) <= max))) return 2;
  // Letters in order inside one word that starts the same ("pnr" for paneer, "chkn" for chicken).
  if (word.length >= 3 && words.some((w) => w[0] === word[0] && inOrder(word, w))) return 1;
  return 0;
}

/**
 * Forgiving search: case and extra spaces never matter, small spelling mistakes still find the item,
 * and every typed word has to match. Best matches first, then the most used and recent.
 */
export function searchItems<T extends Usage>(items: T[], query: string, label: (t: T) => string, now: number): T[] {
  const typed = itemKey(query).split(' ').filter(Boolean);
  if (!typed.length) return rankItems(items, now);
  const scored: { t: T; score: number }[] = [];
  for (const t of items) {
    const text = itemKey(label(t));
    const words = text.split(/[^a-z0-9]+/).filter(Boolean);
    let score = 0;
    for (const w of typed) {
      const m = wordMatch(w, text, words);
      if (!m) {
        score = 0;
        break;
      }
      score += m;
    }
    if (score) scored.push({ t, score });
  }
  return scored.sort((a, b) => b.score - a.score || itemScore(b.t, now) - itemScore(a.t, now) || b.t.lastUsed - a.t.lastUsed).map((x) => x.t);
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
