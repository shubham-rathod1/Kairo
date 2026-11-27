/** Web preview only. */
const KEY = 'kairo.refreshToken';

export const secureStorage = {
  getRefreshToken: async () => globalThis.localStorage?.getItem(KEY) ?? null,
  setRefreshToken: async (t: string) => globalThis.localStorage?.setItem(KEY, t),
  clear: async () => globalThis.localStorage?.removeItem(KEY),
};
