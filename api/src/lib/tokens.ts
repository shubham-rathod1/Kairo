import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

/** 256-bit opaque token, URL-safe. */
export const newOpaqueToken = () => randomBytes(32).toString('base64url');

export const newResetCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

export function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * Keyed hash for short secrets such as 6-digit reset codes. A plain sha256 of a 6-digit code can be
 * reversed in a moment by trying all million codes, so a leaked database row would reveal live codes;
 * with a server-side key it can't. The key is derived from JWT_SECRET so no new setting is needed.
 */
export const hmacHex = (key: string, v: string) => createHmac('sha256', key).update(v).digest('hex');
