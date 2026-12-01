/**
 * The user's own changes to their quest list, on top of the plan. Pure and import-free (types only)
 * so it runs under `node --test` (see test/quest-edits.test.ts).
 *
 * The plan's quests stay the base. Permanent edits rename or hide plan quests by id (added quests live
 * in extraQuests). Period edits ("Just today" / "This week") are keyed by the day or week key and
 * simply stop applying once that period is over. Ids never change, so done history, XP and streaks stay.
 */
import type { Quest } from './plan/types';

/** `base` is the plan's own title, kept when the user renames a quest so smart quests stay smart. */
export type EditableQuest = Quest & { id: string; base?: string; days?: number; image?: string };

/** How a quest looks and when it repeats: a picture key and a day mask (see quest-days.ts). */
export type QuestLook = { days?: number; image?: string };

export type QuestEdits = {
  /** plan quest id -> the user's title, and the plan title it replaced */
  renamed: Record<string, { title: string; base: string }>;
  /** plan quest id -> the plan title it had when the user removed it */
  hidden: Record<string, string>;
  /** plan quest id -> its picture and repeat days, with the plan title so it survives Edit my plan.
   * Added quests keep these on the quest itself. Older records have none. */
  meta?: Record<string, QuestLook & { base: string }>;
  /** Quest ids in the order the user dragged them to. Ids not listed keep their place after these. */
  order?: string[];
};

export type PeriodEdit = { renamed: Record<string, string>; hidden: string[]; added: EditableQuest[] };
/** day key (2026-11-28) or week key (w2026-11-23) -> what changes in that period only */
export type PeriodEdits = Record<string, PeriodEdit>;

export const emptyEdits = (): QuestEdits => ({ renamed: {}, hidden: {} });
export const emptyPeriod = (): PeriodEdit => ({ renamed: {}, hidden: [], added: [] });

/** XP by size, so the user picks small / medium / large rather than a number. */
export const QUEST_SIZES = [
  { id: 's', label: 'Small', xp: 10 },
  { id: 'm', label: 'Medium', xp: 15 },
  { id: 'l', label: 'Large', xp: 25 },
] as const;

const isPlanId = (id: string) => /^q\d+$/.test(id);

export const norm = (title: string) => title.trim().toLowerCase().replace(/\s+/g, ' ');

/** The plan's title for a quest, even after the user renamed it. */
export const baseTitle = (q: Quest & { base?: string }) => q.base ?? q.title;

/** Plan quests with permanent edits applied, then the user's added quests. */
export function resolveQuests<T extends EditableQuest>(plan: T[], extra: T[], edits: QuestEdits | undefined): T[] {
  const e = edits ?? emptyEdits();
  const out: T[] = [];
  for (const q of plan) {
    if (e.hidden[q.id] != null) continue;
    const r = e.renamed[q.id];
    const m = e.meta?.[q.id];
    const look = m ? { ...(m.days != null ? { days: m.days } : {}), ...(m.image ? { image: m.image } : {}) } : {};
    out.push(r ? { ...q, ...look, title: r.title, base: q.title } : m ? { ...q, ...look } : q);
  }
  return [...out, ...extra];
}

export type PeriodKeys = { day: string; week: string };

const keyOf = (q: Quest, keys: PeriodKeys) => (q.cadence === 'weekly' ? keys.week : keys.day);

/** Today's (and this week's) one-off changes applied to the list: hide, rename, and add. */
export function applyPeriodEdits<T extends EditableQuest>(quests: T[], periods: PeriodEdits | undefined, keys: PeriodKeys): T[] {
  const p = periods ?? {};
  const out: T[] = [];
  for (const q of quests) {
    const edit = p[keyOf(q, keys)];
    if (edit?.hidden.includes(q.id)) continue;
    const title = edit?.renamed[q.id];
    out.push(title ? { ...q, title, base: baseTitle(q) } : q);
  }
  return [...out, ...(periodAdds(p, keys) as T[])];
}

/** Quests added for this day or week only. */
export function periodAdds(periods: PeriodEdits | undefined, keys: PeriodKeys): EditableQuest[] {
  const p = periods ?? {};
  return [...(p[keys.day]?.added ?? []), ...(p[keys.week]?.added ?? [])];
}

/** Drop period edits from past days and weeks. */
export function prunePeriods(periods: PeriodEdits | undefined, keys: PeriodKeys): PeriodEdits {
  const out: PeriodEdits = {};
  for (const k of [keys.day, keys.week]) if (periods?.[k]) out[k] = periods[k]!;
  return out;
}

/** Change one period's edit, keeping only current periods. */
export function updatePeriod(periods: PeriodEdits | undefined, keys: PeriodKeys, key: string, change: (e: PeriodEdit) => PeriodEdit): PeriodEdits {
  const kept = prunePeriods(periods, keys);
  const cur = kept[key] ?? emptyPeriod();
  return { ...kept, [key]: change({ renamed: { ...cur.renamed }, hidden: [...cur.hidden], added: [...cur.added] }) };
}

/**
 * Plan quest ids are positions (q0, q1, ...), so after Edit my plan the same id can be a different quest.
 * Map each edit to the new plan's quest with the same plan title (training quests match each other,
 * whatever the split day says); edits for quests the new plan no longer has are dropped.
 */
export function remapEdits(edits: QuestEdits | undefined, next: EditableQuest[], isSame: (oldTitle: string, q: EditableQuest) => boolean): QuestEdits {
  const e = edits ?? emptyEdits();
  const out = emptyEdits();
  const find = (oldTitle: string) => next.find((q) => norm(q.title) === norm(oldTitle)) ?? next.find((q) => isSame(oldTitle, q));
  for (const r of Object.values(e.renamed)) {
    const q = find(r.base);
    if (q) out.renamed[q.id] = { title: r.title, base: q.title };
  }
  for (const base of Object.values(e.hidden)) {
    const q = find(base);
    if (q) out.hidden[q.id] = q.title;
  }
  for (const m of Object.values(e.meta ?? {})) {
    const q = find(m.base);
    if (q) (out.meta ??= {})[q.id] = { ...m, base: q.title };
  }
  // Plan ids are positions and mean other quests in a new plan; the user's own quests keep their place.
  const kept = (e.order ?? []).filter((id) => !isPlanId(id));
  if (kept.length) out.order = kept;
  return out;
}

/** The parts of progress that quest edits may change. XP, stat XP, done history and active days are never among them. */
export type EditState = { quests: EditableQuest[]; extraQuests: EditableQuest[]; questEdits?: QuestEdits; periodEdits?: PeriodEdits };
type EditResult = { extraQuests: EditableQuest[]; questEdits: QuestEdits; periodEdits: PeriodEdits };
export type Scope = 'period' | 'always';


function locate(s: EditState, id: string, keys: PeriodKeys) {
  const oneOff = periodAdds(s.periodEdits, keys).find((q) => q.id === id);
  const quest = oneOff ?? s.quests.find((q) => q.id === id);
  return quest ? { quest, oneOff: oneOff != null, key: keyOf(quest, keys) } : null;
}

/** Rename by id, so done history and alarms stay with the quest. Null when there is no such quest. */
export function renameIn(s: EditState, id: string, raw: string, scope: Scope, keys: PeriodKeys): EditResult | null {
  const title = raw.trim();
  const found = title ? locate(s, id, keys) : null;
  if (!found) return null;
  const { quest, oneOff, key } = found;
  let extraQuests = s.extraQuests;
  let questEdits = s.questEdits ?? emptyEdits();
  let periodEdits: PeriodEdits;
  if (oneOff) {
    periodEdits = updatePeriod(s.periodEdits, keys, key, (e) => ({ ...e, added: e.added.map((q) => (q.id === id ? { ...q, title } : q)) }));
  } else if (scope === 'period') {
    periodEdits = updatePeriod(s.periodEdits, keys, key, (e) => ({ ...e, renamed: { ...e.renamed, [id]: title } }));
  } else {
    // Every day from now: a one-off rename for today gives way.
    periodEdits = updatePeriod(s.periodEdits, keys, key, (e) => {
      const { [id]: _gone, ...renamed } = e.renamed;
      return { ...e, renamed };
    });
    if (isPlanId(id)) {
      const base = baseTitle(quest);
      const { [id]: _old, ...renamed } = questEdits.renamed;
      questEdits = { ...questEdits, renamed: norm(title) === norm(base) ? renamed : { ...renamed, [id]: { title, base } } };
    } else {
      extraQuests = extraQuests.map((q) => (q.id === id ? { ...q, title } : q));
    }
  }
  return { extraQuests, questEdits, periodEdits };
}

/** Take a quest off the list, for this period or for good. XP it already earned is not touched. */
export function hideIn(s: EditState, id: string, scope: Scope, keys: PeriodKeys): EditResult | null {
  const found = locate(s, id, keys);
  if (!found) return null;
  const { quest, oneOff, key } = found;
  let extraQuests = s.extraQuests;
  let questEdits = s.questEdits ?? emptyEdits();
  let periodEdits = prunePeriods(s.periodEdits, keys);
  if (oneOff) {
    periodEdits = updatePeriod(periodEdits, keys, key, (e) => ({ ...e, added: e.added.filter((q) => q.id !== id) }));
  } else if (scope === 'period') {
    periodEdits = updatePeriod(periodEdits, keys, key, (e) => ({ ...e, hidden: e.hidden.includes(id) ? e.hidden : [...e.hidden, id] }));
  } else if (isPlanId(id)) {
    questEdits = { ...questEdits, hidden: { ...questEdits.hidden, [id]: baseTitle(quest) } };
  } else {
    extraQuests = extraQuests.filter((q) => q.id !== id);
  }
  return { extraQuests, questEdits, periodEdits };
}

const clean = (look: QuestLook): QuestLook => ({ ...(look.days != null ? { days: look.days } : {}), ...(look.image ? { image: look.image } : {}) });

/**
 * Set a quest's picture and repeat days. Plan quests keep them in questEdits.meta (by id, with the plan
 * title); added and one-off quests keep them on the quest itself. An empty look clears them.
 */
export function lookIn(s: EditState, id: string, look: QuestLook, keys: PeriodKeys): EditResult | null {
  const found = locate(s, id, keys);
  if (!found) return null;
  const { quest, oneOff, key } = found;
  const next = clean(look);
  const apply = <T extends EditableQuest>(q: T): T => {
    const { days: _d, image: _i, ...rest } = q;
    return { ...rest, ...next } as T;
  };
  let extraQuests = s.extraQuests;
  let questEdits = s.questEdits ?? emptyEdits();
  let periodEdits = prunePeriods(s.periodEdits, keys);
  if (oneOff) {
    periodEdits = updatePeriod(periodEdits, keys, key, (e) => ({ ...e, added: e.added.map((q) => (q.id === id ? apply(q) : q)) }));
  } else if (isPlanId(id)) {
    const { [id]: _old, ...meta } = questEdits.meta ?? {};
    questEdits = { ...questEdits, meta: Object.keys(next).length ? { ...meta, [id]: { ...next, base: baseTitle(quest) } } : meta };
  } else {
    extraQuests = extraQuests.map((q) => (q.id === id ? apply(q) : q));
  }
  return { extraQuests, questEdits, periodEdits };
}

/** The list in the user's order: ids in `order` first, in that order, then the rest as they were. */
export function applyOrder<T extends { id: string }>(quests: T[], order: string[] | undefined): T[] {
  if (!order?.length) return quests;
  const at = new Map(order.map((id, i) => [id, i]));
  return quests
    .map((q, i) => ({ q, i, o: at.get(q.id) }))
    .sort((a, b) => (a.o ?? Infinity) - (b.o ?? Infinity) || a.i - b.i)
    .map((x) => x.q);
}

/** A section's new order (e.g. the daily quests) merged into the saved order, other sections untouched. */
export function mergeOrder(order: string[] | undefined, section: string[]): string[] {
  const moved = new Set(section);
  return [...section, ...(order ?? []).filter((id) => !moved.has(id))];
}
