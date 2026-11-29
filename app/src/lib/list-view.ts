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
  /** Rows shown in the main list, open first (and the ones ticked on this visit, in place). */
  shown: T[];
  /** Open rows behind "Show all (n)". */
  hidden: number;
  /** Done rows that sit behind the "Done today (n)" row. Empty for short lists (they show inline). */
  done: T[];
};

/**
 * Open quests first, in plan order. A quest ticked on this visit (`keep`) stays where it was so the
 * tick animates instead of the row jumping away; it moves to the done group on the next visit.
 * Short lists show everything; long ones show `cap` open rows and fold the done ones away.
 */
export function questLayout<T extends { id: string }>(list: T[], isDone: (q: T) => boolean, keep: ReadonlySet<string>, expanded: boolean, cap = OPEN_CAP): QuestLayout<T> {
  const open = list.filter((q) => !isDone(q) || keep.has(q.id));
  const done = list.filter((q) => isDone(q) && !keep.has(q.id));
  if (list.length <= SHORT_LIST) return { shown: [...open, ...done], hidden: 0, done: [] };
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
