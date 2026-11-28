/**
 * Whose data is on this phone. Pure and import-free so it runs under `node --test`.
 *
 * Signing out on purpose clears the phone. But when the session dies on its own (refresh token expired or
 * revoked) the phone keeps its data, including entries that have not synced yet, so nothing is lost.
 * The next sign-in clears it only when a different account signs in.
 */
export function mustClearForSignIn(lastUserId: string | null, nextUserId: string): boolean {
  return !!lastUserId && lastUserId !== nextUserId;
}
