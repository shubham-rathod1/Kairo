/**
 * Progress conflicts between two phones, and plan changes that renumber quests. Pure and import-free
 * (types only) so it runs under `node --test` (see test/progress-merge.test.ts).
 */
import type { Quest, Stat } from './plan/types';

type Id = { id: string };
type Q = Quest & Id;

export type ProgressLike = {
  totalXp: number;
  statXp: Record<Stat, number>;
  done: Record<string, string[]>;
  activeDays: string[];
  extraQuests: Q[];
};

/**
 * This phone has unsynced progress and another phone's newer record arrives. Last write wins would
 * drop one phone's ticks, so keep both: every tick from either side, XP for the ticks only this phone
 * has (looked up with `xpOf`, a quest it can no longer find adds none), every active day and every
 * added quest. Quest edits are not merged here: the caller keeps the newer side's.
 */
export function mergeProgress<P extends ProgressLike>(local: P, remote: P, xpOf: (id: string) => { xp: number; stat: Stat } | null): P {
  const done: Record<string, string[]> = { ...remote.done };
  let totalXp = remote.totalXp;
  const statXp = { ...remote.statXp };
  for (const [key, ids] of Object.entries(local.done)) {
    const theirs = new Set(done[key] ?? []);
    const mine = ids.filter((id) => !theirs.has(id));
    if (!mine.length) continue;
    done[key] = [...(done[key] ?? []), ...mine];
    for (const id of mine) {
      const q = xpOf(id);
      if (!q) continue;
      totalXp += q.xp;
      statXp[q.stat] = (statXp[q.stat] ?? 0) + q.xp;
    }
  }
  const activeDays = [...new Set([...remote.activeDays, ...local.activeDays])].sort();
  const known = new Set(remote.extraQuests.map((q) => q.id));
  const extraQuests = [...remote.extraQuests, ...local.extraQuests.filter((q) => !known.has(q.id))];
  return { ...remote, done, totalXp, statXp, activeDays, extraQuests };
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
