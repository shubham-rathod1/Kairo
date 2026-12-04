/**
 * kairo-api client. Holds the short-lived access token in memory, refreshes it
 * (single-flight) on 401, and reports a hard sign-out when the refresh token is dead.
 *
 * EXPO_PUBLIC_API_URL: Android emulator http://10.0.2.2:4000, phone on Wi-Fi http://<mac-lan-ip>:4000
 */
import { useOnline } from '@/store/online';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type Session = { accessToken: string; refreshToken: string; expiresIn: number };

type Hooks = {
  getRefreshToken: () => Promise<string | null>;
  onSession: (s: Session) => Promise<void>;
  onSignedOut: () => void;
};

let accessToken: string | null = null;
let hooks: Hooks | null = null;
let refreshing: Promise<boolean> | null = null;

export function configureApi(h: Hooks) {
  hooks = h;
}

export function setAccessToken(t: string | null) {
  accessToken = t;
}

/**
 * A request that hangs on a bad mobile connection would otherwise never settle, and background sync
 * waits for the one in flight, so it would stop until the app restarts. AI replies can take ~30 s (more when a provider falls back).
 */
const REQUEST_TIMEOUT_MS = 60_000;

async function raw(path: string, init: RequestInit & { json?: unknown } = {}, token = accessToken): Promise<Response> {
  const { json, ...rest } = init;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      signal: abort.signal,
      ...rest,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      headers: {
        ...(json !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...rest.headers,
      },
    });
    useOnline.getState().set(true);
    return res;
  } catch {
    useOnline.getState().set(false);
    throw new ApiError(0, 'network', "Can't reach Kairo. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  if (!res.ok) throw new ApiError(res.status, body.error ?? 'error', body.message ?? 'Something went wrong');
  return body as T;
}

/** Exchange the stored refresh token for a new pair. Returns false when the session is gone. */
export function refreshSession(): Promise<boolean> {
  if (!hooks) return Promise.resolve(false);
  refreshing ??= (async () => {
    try {
      const refreshToken = await hooks!.getRefreshToken();
      if (!refreshToken) return false;
      const res = await raw('/v1/auth/refresh', { method: 'POST', json: { refreshToken } }, null);
      if (res.status === 401) {
        hooks!.onSignedOut();
        return false;
      }
      const s = await parse<Session>(res);
      accessToken = s.accessToken;
      await hooks!.onSession(s);
      return true;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Authenticated request with one transparent refresh-and-retry. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  let res = await raw(path, init);
  if (res.status === 401 && (await refreshSession())) res = await raw(path, init);
  return parse<T>(res);
}

/** Unauthenticated request (sign in, sign up, reset). */
export async function publicApi<T>(path: string, json: unknown): Promise<T> {
  return parse<T>(await raw(path, { method: 'POST', json }, null));
}
