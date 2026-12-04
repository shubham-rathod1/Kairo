/** Google sign-in is native only; the web preview signs in with email. */
export const googleEnabled = false;
export async function googleIdToken(): Promise<string | null> {
  throw new Error('Google sign-in works in the Android app.');
}
export function googleSignOut() {}
