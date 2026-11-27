import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

import { config } from '../config.js';

/**
 * AES-256-GCM for journal text at rest. Each value carries which key sealed it:
 *   k1: JOURNAL_KEY (set this in production)
 *   d1: a key derived from JWT_SECRET (used only while JOURNAL_KEY is unset)
 * so adding JOURNAL_KEY later keeps older entries readable.
 */
const keys: Record<string, Buffer> = {
  d1: Buffer.from(hkdfSync('sha256', config.JWT_SECRET, 'kairo', 'journal-at-rest-v1', 32)),
};
if (config.JOURNAL_KEY) keys.k1 = Buffer.from(config.JOURNAL_KEY, 'hex');
const current = config.JOURNAL_KEY ? 'k1' : 'd1';

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keys[current]!, iv);
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final(), cipher.getAuthTag()]);
  return `${current}:${iv.toString('base64')}:${body.toString('base64')}`;
}

export function open(sealed: string): string {
  const [id, ivB64, bodyB64] = sealed.split(':');
  const key = id ? keys[id] : undefined;
  if (!key || !ivB64 || !bodyB64) throw new Error('journal: unknown key or bad format');
  const body = Buffer.from(bodyB64, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(body.subarray(body.length - 16));
  return Buffer.concat([decipher.update(body.subarray(0, body.length - 16)), decipher.final()]).toString('utf8');
}
