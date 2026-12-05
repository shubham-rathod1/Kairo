import type { PersistStorage, StateStorage, StorageValue } from 'zustand/middleware';

/**
 * zustand `persist` storage that writes later, not on every change.
 *
 * The stock JSON storage stringifies the whole store and writes it to SQLite synchronously on every
 * `set`. A single Save touched three or four stores (logs, items, game, alarms), each holding months of
 * rows, so the JS thread stalled right when the user tapped Save and the tap felt dead. Here a change
 * only keeps a reference to the new state (zustand state is immutable); one flush a moment later
 * stringifies and writes each changed store once. Reads see the pending value, so nothing is lost
 * between a write and its flush. `flush()` runs when the app goes to the background.
 */
export function createDeferredStorage(backend: StateStorage, delayMs = 400, schedule: (fn: () => void, ms: number) => unknown = setTimeout) {
  const pending = new Map<string, StorageValue<unknown>>();
  let scheduled = false;

  const flush = () => {
    scheduled = false;
    const batch = [...pending];
    pending.clear();
    for (const [name, value] of batch) {
      try {
        void backend.setItem(name, JSON.stringify(value));
      } catch {
        // Disk full or similar: keep the newest value for the next flush rather than drop it.
        if (!pending.has(name)) pending.set(name, value);
      }
    }
  };

  const storage: PersistStorage<unknown> = {
    getItem: (name) => {
      if (pending.has(name)) return pending.get(name) ?? null;
      const raw = backend.getItem(name);
      const parse = (s: string | null) => (s == null ? null : (JSON.parse(s) as StorageValue<unknown>));
      if (raw != null && typeof raw === 'object' && 'then' in raw) return Promise.resolve(raw).then(parse);
      return parse(raw as string | null);
    },
    setItem: (name, value) => {
      pending.set(name, value);
      if (!scheduled) {
        scheduled = true;
        schedule(flush, delayMs);
      }
    },
    removeItem: (name) => {
      pending.delete(name);
      return backend.removeItem(name);
    },
  };

  return { storage, flush, pendingCount: () => pending.size };
}
