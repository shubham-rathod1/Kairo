import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

/** Google's public signing keys. jose caches them and refetches when Google rotates to a new key id. */
let keys: JWTVerifyGetKey = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export type GoogleIdentity = { sub: string; email: string; name?: string };

/** Tests sign their own tokens; this swaps Google's key set for theirs. */
export function setGoogleKeys(k: JWTVerifyGetKey) {
  keys = k;
}

/**
 * Checks a Google ID token from the app: Google's signature, issuer, expiry, and that it was issued for one
 * of our OAuth client ids. Returns null for anything else, including an email Google has not verified.
 */
export async function verifyGoogleIdToken(idToken: string, audiences: string[]): Promise<GoogleIdentity | null> {
  if (!audiences.length) return null;
  try {
    const { payload } = await jwtVerify(idToken, keys, { issuer: ISSUERS, audience: audiences, algorithms: ['RS256'], clockTolerance: 30 });
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const verified = payload.email_verified === true || payload.email_verified === 'true';
    if (!payload.sub || !email || !verified) return null;
    return { sub: payload.sub, email, name: typeof payload.name === 'string' ? payload.name : undefined };
  } catch {
    return null;
  }
}
