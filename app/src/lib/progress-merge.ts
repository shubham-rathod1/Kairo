/**
 * Progress conflicts between two phones, and plan changes that renumber quests. Pure and import-free
 * (types only) so it runs under `node --test` (see test/progress-merge.test.ts).
 */
import type { Quest, Stat } from './plan/types';

type Id = { id: string };
type Q = Quest & Id;

/**
 * One tick or untick of one quest in one period, so a merge can tell a deliberate untick from "never
 * ticked". `xp`/`stat` are what the tick earned, `day` the calendar day it happened (a weekly tick
 * keeps today on the streak). Keyed by tickKey(period, id).
 */
export type Tick = { on: boolean; at: number; xp: number; stat: Stat; day: string };

export type ProgressLike = {
  totalXp: number;
  statXp: Record<Stat, number>;
  done: Record<string, string[]>;
  activeDays: string[];
  extraQuests: (Q & { addedAt?: number })[];
  /** Older records have none: a quest in `done` without a tick counts as ticked at time 0. */
  ticks?: Record<string, Tick>;
  /** Added quests taken off the list: id -> when. Beats the quest unless it was added again later. */
  removed?: Record<string, number>;
  /** Highest level whose level-up was shown. */
  levelSeen?: number;
};

export const tickKey = (period: string, id: string) => `${period}|${id}`;

/** Ticks and tombstones older than this are dropped; only the current day and week can still change. */
const KEEP_MS = 40 * 24 * 60 * 60 * 1000;

export function pruneTicks(ticks: Record<string, Tick> | undefined, now = Date.now()): Record<string, Tick> {
  return Object.fromEntries(Object.entries(ticks ?? {}).filter(([, t]) => t.at >= now - KEEP_MS));
}

export function pruneRemoved(removed: Record<string, number> | undefined, now = Date.now()): Record<string, number> {
  return Object.fromEntries(Object.entries(removed ?? {}).filter(([, at]) => at >= now - 3 * KEEP_MS));
}

/** A day counts towards the streak while a daily quest of that day, or any quest ticked on that day, is still ticked. */
export function dayActive(done: Record<string, string[]>, ticks: Record<string, Tick> | undefined, day: string): boolean {
  return (done[day] ?? []).length > 0 || Object.values(ticks ?? {}).some((t) => t.on && t.day === day);
}

type Entry = { on: boolean; at: number; tick?: Tick };

function entry(p: ProgressLike, period: string, id: string): Entry | null {
  const t = p.ticks?.[tickKey(period, id)];
  if (t) return { on: t.on, at: t.at, tick: t };
  return (p.done[period] ?? []).includes(id) ? { on: true, at: 0 } : null;
}

/**
 * This phone has unsynced progress and another phone's newer record arrives. Per quest and period the
 * later tick or untick wins (a tick from an older record counts as time 0, never ticked loses to both),
 * so an untick on one phone stays unticked. XP and stat XP start from the other phone's totals and move
 * only where the result differs from its state, by what that tick earned (`xpOf` for older records).
 * Added quests from both phones stay unless removed after they were added; the streak keeps every day
 * either phone had, minus days whose every tick was taken back. Quest edits are not merged here.
 */
export function mergeProgress<P extends ProgressLike>(local: P, remote: P, xpOf: (id: string) => { xp: number; stat: Stat } | null): P {
  const pairs = new Map<string, [string, string]>();
  const add = (period: string, id: string) => pairs.set(tickKey(period, id), [period, id]);
  for (const p of [remote, local]) {
    for (const [period, ids] of Object.entries(p.done)) for (const id of ids) add(period, id);
    for (const k of Object.keys(p.ticks ?? {})) {
      const i = k.lastIndexOf('|');
      add(k.slice(0, i), k.slice(i + 1));
    }
  }
  const done: Record<string, string[]> = Object.fromEntries(Object.entries(remote.done).map(([k, v]) => [k, [...v]]));
  const ticks: Record<string, Tick> = {};
  let totalXp = remote.totalXp;
  const statXp = { ...remote.statXp };
  const earned = (e: Entry, id: string) => (e.tick ? { xp: e.tick.xp, stat: e.tick.stat } : xpOf(id));
  for (const [k, [period, id]] of pairs) {
    const l = entry(local, period, id);
    const r = entry(remote, period, id);
    const win = !l ? r : !r ? l : l.at > r.at ? l : r.at > l.at ? r : l.on ? l : r;
    if (!win) continue;
    if (win.tick) ticks[k] = win.tick;
    const was = r?.on ?? false;
    if (win.on === was) continue;
    const q = earned(win.on ? win : (r as Entry), id);
    const delta = q ? (win.on ? q.xp : -q.xp) : 0;
    if (q) {
      totalXp += delta;
      statXp[q.stat] = Math.max(0, (statXp[q.stat] ?? 0) + delta);
    }
    const list = done[period] ?? [];
    done[period] = win.on ? [...list, id] : list.filter((x) => x !== id);
  }
  const days = new Set([...remote.activeDays, ...local.activeDays]);
  for (const t of Object.values(ticks)) if (t.on) days.add(t.day);
  const activeDays = [...days].filter((d) => dayActive(done, ticks, d) || !Object.values(ticks).some((t) => t.day === d)).sort();

  const removed: Record<string, number> = { ...(remote.removed ?? {}) };
  for (const [id, at] of Object.entries(local.removed ?? {})) removed[id] = Math.max(removed[id] ?? 0, at);
  const mineById = new Map(local.extraQuests.map((x) => [x.id, x]));
  const known = new Set(remote.extraQuests.map((x) => x.id));
  const extraQuests = [...remote.extraQuests, ...local.extraQuests.filter((x) => !known.has(x.id))]
    .map((x) => {
      const addedAt = Math.max(x.addedAt ?? 0, mineById.get(x.id)?.addedAt ?? 0);
      return addedAt ? { ...x, addedAt } : x;
    })
    .filter((x) => !(removed[x.id] > (x.addedAt ?? 0)));
  const levelSeen = Math.max(local.levelSeen ?? 0, remote.levelSeen ?? 0) || undefined;
  return { ...remote, done, ticks, totalXp: Math.max(0, totalXp), statXp, activeDays, extraQuests, removed, ...(levelSeen ? { levelSeen } : null) };
}

/** Tick records of `periods` moved to the new plan's ids, like remapDone; ones whose quest left are dropped. */
export function remapTicks(ticks: Record<string, Tick> | undefined, periods: string[], map: Map<string, string>): Record<string, Tick> {
  const out: Record<string, Tick> = {};
  for (const [k, t] of Object.entries(ticks ?? {})) {
    const i = k.lastIndexOf('|');
    const period = k.slice(0, i);
    const id = k.slice(i + 1);
    if (!periods.includes(period) || !isPlanId(id)) out[k] = t;
    else if (map.get(id)) out[tickKey(period, map.get(id) as string)] = t;
  }
  return out;
}

const norm = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ');
const isPlanId = (id: string) => /^q\d+$/.test(id);

/** Old plan quest id -> the new plan's id for the same quest (same title and cadence, or `isSame`). */
export function planIdMap(before: Q[], after: Q[], isSame: (a: Q, b: Q) => boolean): Map<string, string> {
  const map = new Map<string, string>();
  const taken = new Set<string>();
  for (const old of before) {
    const q = after.find((n) => !taken.has(n.id) && n.cadence === old.cadence && norm(n.title) === norm(old.title)) ?? after.find((n) => !taken.has(n.id) && n.cadence === old.cadence && isSame(old, n));
    if (q) {
      map.set(old.id, q.id);
      taken.add(q.id);
    }
  }
  return map;
}

/** Per-quest settings keyed by quest id (alarms) moved to the new plan's ids; ones whose quest left are dropped. */
export function remapById<T>(byId: Record<string, T>, map: Map<string, string>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [id, v] of Object.entries(byId)) if (!isPlanId(id)) out[id] = v;
  for (const [id, v] of Object.entries(byId)) {
    const to = isPlanId(id) ? map.get(id) : undefined;
    if (to) out[to] = v;
  }
  return out;
}

/**
 * Plan quest ids are positions (q0, q1...). After Edit my plan the same id can be a different quest,
 * so today's and this week's ticks move to the new plan's quest with the same title (training quests
 * match each other), and a tick whose quest left the plan is dropped from the list so it cannot show
 * on an unrelated quest. XP already earned is not touched; older days are history and stay as they are.
 */
export function remapDone(done: Record<string, string[]>, keys: string[], before: Q[], after: Q[], isSame: (a: Q, b: Q) => boolean): Record<string, string[]> {
  const map = planIdMap(before, after, isSame);
  const out = { ...done };
  for (const key of keys) {
    const ids = done[key];
    if (!ids) continue;
    const next: string[] = [];
    for (const id of ids) {
      const to = isPlanId(id) ? map.get(id) : id;
      if (to && !next.includes(to)) next.push(to);
    }
    out[key] = next;
  }
  return out;
}
