import { create } from 'zustand';

import { googleIdToken, googleSignOut } from '@/lib/google-auth';
import { ApiError, api, configureApi, publicApi, refreshSession, setAccessToken } from '@/lib/api';
import { kvStorage } from '@/lib/kv';
import { flushStorage } from '@/lib/persist-storage';
import { secureStorage } from '@/lib/secure-storage';
import { mustClearForSignIn } from '@/lib/session-owner';
import { DEFAULT_ALARM_TONE, DEFAULT_REMINDER_TONE } from '@/lib/tones';
import { DEFAULT_REMINDERS, useReminders } from '@/store/reminders';
import { useToast } from '@/store/toast';

/** hasPassword is false for accounts made with Google that never set a password. */
export type User = { id: string; email: string; plan: string; createdAt: string; hasPassword?: boolean };
type Session = { accessToken: string; refreshToken: string; expiresIn: number };
type AuthResponse = Session & { user: User };

type AuthState = {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: User | null;
  bootstrap: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  /** Google account picker, then sign in or create the account. false when the user backed out. */
  signInWithGoogle: () => Promise<boolean>;
  requestReset: (email: string) => Promise<void>;
  resetPassword: (email: string, code: string, password: string) => Promise<void>;
  changePassword: (currentPassword: string | undefined, newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Password to confirm, or for an account without one the typed word DELETE. */
  deleteAccount: (confirm: { password: string } | { confirm: string }) => Promise<void>;
};

/** Listeners that clear per-user data (game, logs, sync cursor) on sign-out. */
const signOutListeners = new Set<() => void>();
const LAST_USER_KEY = 'kairo-last-user';
export const onSignOut = (fn: () => void) => {
  signOutListeners.add(fn);
  return () => signOutListeners.delete(fn);
};

async function saveSession(s: Session) {
  setAccessToken(s.accessToken);
  await secureStorage.setRefreshToken(s.refreshToken);
}

export const useAuth = create<AuthState>()((set, get) => {
  /**
   * clearData: true when the user signs out or deletes the account. false when the session died on its
   * own: the phone keeps its logs (unsynced ones included) and pushes them after the same user signs in.
   */
  const localSignOut = async (clearData: boolean) => {
    setAccessToken(null);
    await secureStorage.clear();
    if (clearData) {
      signOutListeners.forEach((fn) => fn());
      kvStorage.removeItem(LAST_USER_KEY);
      // The cleared stores reach the disk now, not a moment later.
      flushStorage();
    }
    set({ status: 'signedOut', user: null });
  };

  /** A different account is signing in: clear the previous account's data from this phone first. */
  const claimPhone = (user: User) => {
    if (mustClearForSignIn(kvStorage.getItem(LAST_USER_KEY) as string | null, user.id)) signOutListeners.forEach((fn) => fn());
    kvStorage.setItem(LAST_USER_KEY, user.id);
  };

  configureApi({
    getRefreshToken: secureStorage.getRefreshToken,
    onSession: saveSession,
    onSignedOut: () => {
      if (get().status === 'signedIn') void localSignOut(false);
    },
  });

  const signedIn = async (r: AuthResponse) => {
    claimPhone(r.user);
    await saveSession(r);
    set({ status: 'signedIn', user: r.user });
  };

  return {
    status: 'loading',
    user: null,

    bootstrap: async () => {
      const token = await secureStorage.getRefreshToken();
      if (!token) return set({ status: 'signedOut' });
      try {
        if (!(await refreshSession())) return set({ status: 'signedOut' });
        const { user } = await api<{ user: User }>('/v1/me');
        claimPhone(user);
        set({ status: 'signedIn', user });
      } catch (e) {
        // Offline: keep the user in with cached data; requests retry later.
        if (e instanceof ApiError && e.code === 'network') set({ status: 'signedIn' });
        else set({ status: 'signedOut' });
      }
    },

    signIn: async (email, password) => signedIn(await publicApi<AuthResponse>('/v1/auth/login', { email, password })),
    signUp: async (email, password) => signedIn(await publicApi<AuthResponse>('/v1/auth/register', { email, password })),
    signInWithGoogle: async () => {
      const idToken = await googleIdToken();
      if (!idToken) return false;
      await signedIn(await publicApi<AuthResponse>('/v1/auth/google', { idToken }));
      return true;
    },
    requestReset: async (email) => {
      await publicApi('/v1/auth/password/forgot', { email });
    },
    resetPassword: async (email, code, password) => signedIn(await publicApi<AuthResponse>('/v1/auth/password/reset', { email, code, password })),
    changePassword: async (currentPassword, newPassword) => {
      await saveSession(await api<Session>('/v1/me/password', { method: 'POST', json: { currentPassword, newPassword } }));
      const user = get().user;
      if (user && user.hasPassword === false) set({ user: { ...user, hasPassword: true } });
    },

    signOut: async () => {
      const refreshToken = await secureStorage.getRefreshToken();
      if (refreshToken) await publicApi('/v1/auth/logout', { refreshToken }).catch(() => {});
      googleSignOut();
      await localSignOut(true);
    },

    deleteAccount: async (confirm) => {
      await api('/v1/me', { method: 'DELETE', json: confirm });
      googleSignOut();
      // Wipe this phone too: logs, progress, plan, journal, chat, items and sync cursor (sign-out
      // listeners), plus the reminder settings. Scheduled alerts are cancelled once signed out.
      await localSignOut(true);
      useReminders.setState({ enabled: false, promptDismissed: false, promptDismissedAt: undefined, promptFinal: undefined, items: DEFAULT_REMINDERS, tone: DEFAULT_REMINDER_TONE, alarmTone: DEFAULT_ALARM_TONE });
      flushStorage();
      useToast.getState().show('Account deleted. All your data is gone.', undefined, 5000);
    },
  };
});
