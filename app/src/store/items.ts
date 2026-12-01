import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { ITEM_CAPS, emptyLibrary, itemKey, mergeLibrary, moneyKey, upsertItem, type ItemKind, type Library, type SavedExercise, type SavedFood, type SavedMoney } from '@/lib/items';
import { kvStorage } from '@/lib/kv';

/**
 * "My items": what the user logged before, for one-tap quick picks in the loggers. Saved on the phone and
 * synced inside the progress record (kind "state", id "game") so it survives a reinstall.
 */
type ItemsState = Library & {
  updatedAt: number;
  dirty: boolean;
  /** "kind|key" changed or deleted since the last sync, so a pull from another phone does not undo them. */
  changed: string[];
  removed: string[];
  saveFood: (f: Pick<SavedFood, 'name' | 'calories' | 'proteinG'>, opts?: { keepValues?: boolean }) => void;
  saveExercise: (e: Pick<SavedExercise, 'name' | 'sets' | 'reps' | 'weightKg'>) => void;
  saveMoney: (m: Pick<SavedMoney, 'type' | 'note' | 'category' | 'amount'>) => void;
  /** Change a saved item from My items. A new name moves it to the new key. */
  edit: <K extends ItemKind>(kind: K, key: string, patch: Partial<Library[K][string]>) => void;
  remove: (kind: ItemKind, key: string) => void;
  /** Save a dragged order for one kind: keys top first. */
  reorder: (kind: ItemKind, keys: string[]) => void;
  applyRemote: (lib: Partial<Library>, updatedAt: number) => void;
  markClean: (updatedAt: number) => void;
  reset: () => void;
};

const touched = () => ({ updatedAt: Date.now(), dirty: true });
const add = (list: string[] | undefined, k: string) => ((list ?? []).includes(k) ? (list ?? []) : [...(list ?? []), k]);

export const useItems = create<ItemsState>()(
  persist(
    (set, get) => ({
      ...emptyLibrary(),
      updatedAt: 0,
      dirty: false,
      changed: [],
      removed: [],

      saveFood: (f, opts) => {
        const name = f.name.trim();
        set({ foods: upsertItem(get().foods, { ...f, name }, itemKey(name), Date.now(), { keepValues: opts?.keepValues, cap: ITEM_CAPS.foods }), changed: add(get().changed, `foods|${itemKey(name)}`), ...touched() });
      },

      saveExercise: (e) => {
        const name = e.name.trim();
        set({ exercises: upsertItem(get().exercises, { ...e, name }, itemKey(name), Date.now(), { cap: ITEM_CAPS.exercises }), changed: add(get().changed, `exercises|${itemKey(name)}`), ...touched() });
      },

      saveMoney: (m) => {
        const note = m.note.trim();
        // A note is what makes an entry worth repeating ("Rent", "Netflix"); bare amounts are not saved.
        if (!note) return;
        set({ money: upsertItem(get().money, { ...m, note }, moneyKey({ ...m, note }), Date.now(), { cap: ITEM_CAPS.money }), changed: add(get().changed, `money|${moneyKey({ ...m, note })}`), ...touched() });
      },

      edit: (kind, key, patch) => {
        const table = get()[kind] as Record<string, Library[typeof kind][string]>;
        const cur = table[key];
        if (!cur) return;
        const row = { ...cur, ...patch } as Library[typeof kind][string];
        const nextKey = kind === 'money' ? moneyKey(row as SavedMoney) : itemKey((row as SavedFood).name);
        if (!nextKey || nextKey.endsWith('|')) return;
        const { [key]: _old, ...rest } = table;
        // Renamed onto an item that already exists: the edited one replaces it, keeping the higher use count.
        const uses = Math.max(row.uses, rest[nextKey]?.uses ?? 0);
        const removed = nextKey === key ? get().removed : add(get().removed, `${kind}|${key}`);
        set({ [kind]: { ...rest, [nextKey]: { ...row, key: nextKey, uses } }, changed: add(get().changed, `${kind}|${nextKey}`), removed: (removed ?? []).filter((r) => r !== `${kind}|${nextKey}`), ...touched() } as Partial<ItemsState>);
      },

      remove: (kind, key) => {
        const { [key]: _gone, ...rest } = get()[kind];
        set({ [kind]: rest, removed: add(get().removed, `${kind}|${key}`), ...touched() } as Partial<ItemsState>);
      },

      reorder: (kind, keys) => {
        const table = { ...(get()[kind] as Record<string, Library[typeof kind][string]>) };
        let changed = get().changed;
        keys.forEach((k, pos) => {
          const cur = table[k];
          if (!cur || cur.pos === pos) return;
          table[k] = { ...cur, pos };
          changed = add(changed, `${kind}|${k}`);
        });
        set({ [kind]: table, changed, ...touched() } as Partial<ItemsState>);
      },

      applyRemote: (lib, updatedAt) => {
        const s = get();
        // Unsynced changes here: merge instead of replacing, so a pull never drops a meal saved offline.
        if (s.dirty) {
          set({ ...mergeLibrary(libraryOf(s), lib, s.changed ?? [], s.removed ?? []), updatedAt: Math.max(Date.now(), s.updatedAt, updatedAt + 1) });
          return;
        }
        if (s.updatedAt > updatedAt) return;
        set({ foods: lib.foods ?? {}, exercises: lib.exercises ?? {}, money: lib.money ?? {}, updatedAt, dirty: false });
      },

      markClean: (updatedAt) => {
        if (get().updatedAt === updatedAt) set({ dirty: false, changed: [], removed: [] });
      },

      reset: () => set({ ...emptyLibrary(), updatedAt: 0, dirty: false, changed: [], removed: [] }),
    }),
    { name: 'kairo-items', storage: createJSONStorage(() => kvStorage), version: 1 },
  ),
);

export const libraryOf = (s: Library): Library => ({ foods: s.foods, exercises: s.exercises, money: s.money });
