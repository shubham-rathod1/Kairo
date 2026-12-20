/**
 * How long lists stay short on screen. Pure and import-free so it runs under `node --test`
 * (see test/list-view.test.ts).
 */

/** A list this long or shorter shows every row, done ones last; longer lists cap and collapse. */
export const SHORT_LIST = 6;
/** Open quests shown before "Show all (n)". */
export const OPEN_CAP = 6;
/** Expanded lists longer than this get stat sub-headings. */
export const GROUP_OVER = 8;
/** Logged rows shown per page ("Show more" adds this many). */
export const PAGE = 10;

export type QuestLayout<T> = {
  /** Open rows in the main list (plus any quest ticked a moment ago, for the length of its tick animation). */
  shown: T[];
  /** Open rows behind "Show all (n)". */
  hidden: number;
  /** Done rows. They always sit in the folded "n done" group under the list, never crossed out in it. */
  done: T[];
};

/**
 * Open quests first, in plan order; done quests always go to the done group, whatever the list's length.
 * A quest ticked a moment ago (`settling`) stays in place only while its check animates, then the screen
 * drops it from the set and it moves to the done group. Long lists show `cap` open rows.
 */
export function questLayout<T extends { id: string }>(list: T[], isDone: (q: T) => boolean, settling: ReadonlySet<string>, expanded: boolean, cap = OPEN_CAP): QuestLayout<T> {
  const open = list.filter((q) => !isDone(q) || settling.has(q.id));
  const done = list.filter((q) => isDone(q) && !settling.has(q.id));
  if (list.length <= SHORT_LIST) return { shown: open, hidden: 0, done };
  const shown = expanded ? open : open.slice(0, cap);
  return { shown, hidden: open.length - shown.length, done };
}

/** Rows grouped under their stat, groups in first-seen order. Only used for long expanded lists. */
export function groupBy<T, K extends string>(list: T[], keyOf: (x: T) => K): { key: K; items: T[] }[] {
  const by = new Map<K, T[]>();
  for (const x of list) by.set(keyOf(x), [...(by.get(keyOf(x)) ?? []), x]);
  return [...by.entries()].map(([key, items]) => ({ key, items }));
}

/** Label for the "more" control under a paged list, or null when everything is shown. */
export function moreLabel(total: number, shown: number, page = PAGE): string | null {
  const left = total - shown;
  if (left <= 0) return null;
  return left <= page ? `Show ${left} more` : `Show ${page} more (${left} left)`;
}
