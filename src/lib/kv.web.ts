import type { StateStorage } from 'zustand/middleware';

/** Web preview only: localStorage. */
export const kvStorage: StateStorage = {
  getItem: (k) => globalThis.localStorage?.getItem(k) ?? null,
  setItem: (k, v) => globalThis.localStorage?.setItem(k, v),
  removeItem: (k) => globalThis.localStorage?.removeItem(k),
};
