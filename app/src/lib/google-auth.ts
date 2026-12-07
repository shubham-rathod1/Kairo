import { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } from '@react-native-google-signin/google-signin';

/**
 * Native Google sign-in (Android account picker). The app only needs an ID token, which the API checks
 * with Google. webClientId must be the *Web* OAuth client id: Google issues the ID token for it.
 * The Android OAuth client (package + SHA-1) needs no id here; Google matches it by the app's signature.
 */
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';

export const googleEnabled = WEB_CLIENT_ID.length > 0;

let configured = false;
function configure() {
  if (configured) return;
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, scopes: ['email', 'profile'] });
  configured = true;
}

/** Small debug tail for error messages: Google's code and text, and which client id this bundle carries. */
function diag(e: { code?: unknown; message?: unknown }) {
  const msg = typeof e.message === 'string' ? e.message.slice(0, 120) : '';
  return `(code ${String(e.code)}, client ${WEB_CLIENT_ID.slice(0, 12)}${msg ? `: ${msg}` : ''})`;
}

/** Opens Google's account picker. Resolves the ID token, or null when the user backs out. */
export async function googleIdToken(): Promise<string | null> {
  configure();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Forget the last pick so the picker always shows: people with two Google accounts can choose.
    await GoogleSignin.signOut().catch(() => {});
    const res = await GoogleSignin.signIn();
    if (!isSuccessResponse(res)) return null;
    if (!res.data.idToken) throw new Error('Google did not return a sign-in token. Please try again.');
    return res.data.idToken;
  } catch (e) {
    if (isErrorWithCode(e)) {
      if (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS) return null;
      if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new Error('Google Play services is needed for Google sign-in on this phone.');
      // DEVELOPER_ERROR (10) = the Android OAuth client's SHA-1 or package doesn't match this build.
      if (String(e.code) === '10' || e.code === 'DEVELOPER_ERROR') throw new Error(`Google sign-in is not set up for this build yet. Use email for now. ${diag(e)}`);
      throw new Error(`Google sign-in failed. Please try again. ${diag(e)}`);
    }
    throw e instanceof Error ? e : new Error('Google sign-in failed. Please try again.');
  }
}

/** Best effort: forget the Google account on this phone when the user signs out of Kairo. */
export function googleSignOut() {
  if (!configured) return;
  GoogleSignin.signOut().catch(() => {});
}
