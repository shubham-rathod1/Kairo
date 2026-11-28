import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { ITEM_CAPS, emptyLibrary, itemKey, moneyKey, upsertItem, type ItemKind, type Library, type SavedExercise, type SavedFood, type SavedMoney } from '@/lib/items';
import { kvStorage } from '@/lib/kv';

/**
 * "My items": what the user logged before, for one-tap quick picks in the loggers. Saved on the phone and
 * synced inside the progress record (kind "state", id "game") so it survives a reinstall.
 */
type ItemsState = Library & {
  updatedAt: number;
  dirty: boolean;
  saveFood: (f: Pick<SavedFood, 'name' | 'calories' | 'proteinG'>, opts?: { keepValues?: boolean }) => void;
  saveExercise: (e: Pick<SavedExercise, 'name' | 'sets' | 'reps' | 'weightKg'>) => void;
  saveMoney: (m: Pick<SavedMoney, 'type' | 'note' | 'category' | 'amount'>) => void;
  /** Change a saved item from My items. A new name moves it to the new key. */
  edit: <K extends ItemKind>(kind: K, key: string, patch: Partial<Library[K][string]>) => void;
  remove: (kind: ItemKind, key: string) => void;
  applyRemote: (lib: Partial<Library>, updatedAt: number) => void;
  markClean: (updatedAt: number) => void;
  reset: () => void;
};

const touched = () => ({ updatedAt: Date.now(), dirty: true });

export const useItems = create<ItemsState>()(
  persist(
    (set, get) => ({
      ...emptyLibrary(),
      updatedAt: 0,
      dirty: false,

      saveFood: (f, opts) => {
        const name = f.name.trim();
        set({ foods: upsertItem(get().foods, { ...f, name }, itemKey(name), Date.now(), { keepValues: opts?.keepValues, cap: ITEM_CAPS.foods }), ...touched() });
      },

      saveExercise: (e) => {
        const name = e.name.trim();
        set({ exercises: upsertItem(get().exercises, { ...e, name }, itemKey(name), Date.now(), { cap: ITEM_CAPS.exercises }), ...touched() });
      },

      saveMoney: (m) => {
        const note = m.note.trim();
        // A note is what makes an entry worth repeating ("Rent", "Netflix"); bare amounts are not saved.
        if (!note) return;
        set({ money: upsertItem(get().money, { ...m, note }, moneyKey({ ...m, note }), Date.now(), { cap: ITEM_CAPS.money }), ...touched() });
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
        set({ [kind]: { ...rest, [nextKey]: { ...row, key: nextKey, uses } }, ...touched() } as Partial<ItemsState>);
      },

      remove: (kind, key) => {
        const { [key]: _gone, ...rest } = get()[kind];
        set({ [kind]: rest, ...touched() } as Partial<ItemsState>);
      },

      applyRemote: (lib, updatedAt) => {
        if (get().updatedAt > updatedAt) return;
        set({ foods: lib.foods ?? {}, exercises: lib.exercises ?? {}, money: lib.money ?? {}, updatedAt, dirty: false });
      },

      markClean: (updatedAt) => {
        if (get().updatedAt === updatedAt) set({ dirty: false });
      },

      reset: () => set({ ...emptyLibrary(), updatedAt: 0, dirty: false }),
    }),
    { name: 'kairo-items', storage: createJSONStorage(() => kvStorage), version: 1 },
  ),
);

export const libraryOf = (s: Library): Library => ({ foods: s.foods, exercises: s.exercises, money: s.money });
