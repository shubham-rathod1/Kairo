import { AppState } from 'react-native';

import { api } from '@/lib/api';
import { kvStorage } from '@/lib/kv';
import type { Library } from '@/lib/items';
import type { Plan, Profile } from '@/lib/plan/types';
import { onSignOut, useAuth } from '@/store/auth';
import { progressOf, useGame, type Progress } from '@/store/game';
import { stopBilling, useBilling } from '@/lib/billing';
import { useChat } from '@/store/chat';
import { useItems, libraryOf } from '@/store/items';
import { useJournal } from '@/store/journal';
import { useMoney } from '@/store/money';
import { useQuestAlarms } from '@/store/quest-alarms';
import { useReport } from '@/store/report';
import { useWater } from '@/store/water';
import { trainOf, useTrain, type TrainSetup } from '@/store/train';
import { payload, useLogs, type LogKind } from '@/store/logs';

const CURSOR_KEY = 'kairo-sync-cursor';
/** Older apps ignore 'baskets' rows they pull (they only apply the kinds they know). */
const LOG_KINDS: LogKind[] = ['workouts', 'meals', 'transactions', 'baskets'];
/** Rows per sync request; the server's limit is 1000. */
const BATCH = 400;

type Change = { kind: LogKind | 'state'; id: string; data: Record<string, unknown>; updatedAt: number; deleted: boolean };

/** Apply what the server sent. The progress record also carries My items (older apps leave them out). */
function applyChanges(changes: Change[]) {
  for (const c of changes) {
    if (c.kind === 'state') {
      if (c.id !== 'game') continue;
      const { items, train, ...progress } = c.data as Progress & { items?: Partial<Library>; train?: TrainSetup };
      useGame.getState().applyRemoteProgress(progress, c.updatedAt);
      if (items) useItems.getState().applyRemote(items, c.updatedAt);
      // Train setup (split, own workouts and exercises, kg/lb): the newer one wins. Older apps send none.
      if (train) useTrain.getState().applyRemote(train);
    } else if (LOG_KINDS.includes(c.kind)) useLogs.getState().applyRemote(c.kind, c.id, c.data, c.updatedAt, c.deleted);
  }
}

let running: Promise<void> | null = null;
let queued = false;

/** Push every dirty row, pull everything changed since our cursor, last write wins. */
export function syncNow(): Promise<void> {
  if (useAuth.getState().status !== 'signedIn') return Promise.resolve();
  if (running) {
    queued = true;
    return running;
  }
  running = (async () => {
    try {
      // Pull first whenever the progress record is about to go up, so it carries what other phones did
      // since we last synced (merged in applyRemoteProgress) instead of overwriting it.
      if (useItems.getState().dirty || useGame.getState().progressDirty || useTrain.getState().dirty) {
        const since = Number((await kvStorage.getItem(CURSOR_KEY)) ?? 0);
        const pulled = await api<{ cursor: number; changes: Change[] }>('/v1/sync', { method: 'POST', json: { since, changes: [] } });
        applyChanges(pulled.changes);
        await kvStorage.setItem(CURSOR_KEY, String(pulled.cursor));
      }
      const logs = useLogs.getState();
      const game = useGame.getState();
      const items = useItems.getState();
      const train = useTrain.getState();
      const changes: Change[] = [];
      for (const kind of LOG_KINDS) {
        for (const row of Object.values(logs[kind])) {
          if (row.dirty) changes.push({ kind, id: row.id, data: payload(row as never), updatedAt: row.updatedAt, deleted: row.deleted });
        }
      }
      const stateAt = Math.max(game.progressUpdatedAt, items.updatedAt, train.at);
      if (game.progressDirty || items.dirty || train.dirty) {
        changes.push({ kind: 'state', id: 'game', data: { ...progressOf(game), items: libraryOf(items), ...(train.at ? { train: trainOf(train) } : null) }, updatedAt: stateAt, deleted: false });
      }

      // The server takes at most 1000 rows a request: a long offline stretch goes up in batches instead of
      // being refused every time (which used to stop syncing for good). The progress record goes last.
      let i = 0;
      do {
        const batch = changes.slice(i, i + BATCH);
        i += BATCH;
        const since = Number((await kvStorage.getItem(CURSOR_KEY)) ?? 0);
        const res = await api<{ cursor: number; changes: Change[] }>('/v1/sync', { method: 'POST', json: { since, changes: batch } });
        const clean: { kind: LogKind; id: string; updatedAt: number }[] = [];
        for (const c of batch) {
          if (c.kind === 'state') {
            useGame.getState().markProgressClean(game.progressUpdatedAt, stateAt);
            useItems.getState().markClean(items.updatedAt);
            useTrain.getState().markClean(train.at);
          } else clean.push({ kind: c.kind, id: c.id, updatedAt: c.updatedAt });
        }
        // One store update for the batch, not one per row (each used to re-render and rewrite the log).
        useLogs.getState().markCleanMany(clean);
        applyChanges(res.changes);
        await kvStorage.setItem(CURSOR_KEY, String(res.cursor));
      } while (i < changes.length);
    } catch {
      // Offline or server down: dirty rows stay dirty and go next time.
    } finally {
      running = null;
      if (queued) {
        queued = false;
        void syncNow();
      }
    }
  })();
  return running;
}

/** After sign-in: pull the server's profile and plan so a returning user skips onboarding. */
export async function hydrateFromServer() {
  const [{ profile }, { plan }] = await Promise.all([
    api<{ profile: Profile | null }>('/v1/profile'),
    api<{ plan: Plan | null }>('/v1/plans/latest'),
  ]);
  if (profile && plan) useGame.getState().setPlan(profile, plan);
  await syncNow();
  await useJournal.getState().refresh();
}

let started = false;

/** Background sync: on foreground, and a few seconds after any local change. */
export function startSync() {
  if (started) return;
  started = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 3000);
  };
  useLogs.subscribe(soon);
  useGame.subscribe((s, prev) => {
    if (s.progressDirty && s.progressUpdatedAt !== prev.progressUpdatedAt) soon();
  });
  useItems.subscribe((s, prev) => {
    if (s.dirty && s.updatedAt !== prev.updatedAt) soon();
  });
  useTrain.subscribe((s, prev) => {
    if (s.dirty && s.at !== prev.at) soon();
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void syncNow().then(() => useJournal.getState().refresh());
      void useBilling.getState().refresh();
    }
  });
  onSignOut(() => {
    clearTimeout(timer);
    useLogs.getState().reset();
    useGame.getState().reset();
    useJournal.getState().reset();
    useMoney.getState().reset();
    useBilling.getState().reset();
    useWater.getState().reset();
    useReport.getState().reset();
    useQuestAlarms.getState().reset();
    useItems.getState().reset();
    useTrain.getState().reset();
    // Today's chat is personal: the next account on this phone must not see it.
    useChat.getState().clear();
    void stopBilling();
    void kvStorage.removeItem(CURSOR_KEY);
  });
}

/** Changes on this phone the server does not have yet: log rows, progress/items, journal entries and deletes. */
export function unsyncedCount(): number {
  const logs = useLogs.getState();
  const rows = LOG_KINDS.reduce((n, kind) => n + Object.values(logs[kind]).filter((r) => r.dirty).length, 0);
  const journal = useJournal.getState();
  const entries = Object.values(journal.entries).filter((e) => e.pending).length + journal.deletions.length;
  return rows + entries + (useGame.getState().progressDirty || useItems.getState().dirty ? 1 : 0);
}

/** Sign-out: push what is waiting first, and only warn when something still could not go up. */
export async function flushBeforeSignOut(): Promise<number> {
  await syncNow();
  await useJournal.getState().refresh();
  return unsyncedCount();
}
