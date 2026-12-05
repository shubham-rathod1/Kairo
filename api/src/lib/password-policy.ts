import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

import { z } from 'zod';

/**
 * Password rules for every place a password is chosen (sign-up, reset, change/set), following NIST
 * SP 800-63B: a minimum length, a blocklist of common passwords, no forced symbol/upper-case mixes.
 * The app shows the same length and repeat rules as a hint (app/src/lib/password-rules.ts); the
 * blocklist lives only here.
 */
export const PASSWORD_MIN = 10;
/** Argon2 hashes the whole input, so a cap keeps a huge "password" from tying up the CPU. */
export const PASSWORD_MAX = 128;
const PASSWORD_MAX_BYTES = 256;

/** Any password field sent to the API (sign-in, current password, delete confirm): bounded, no rules. */
export const AnyPassword = z
  .string()
  .min(1, 'Enter your password')
  .max(PASSWORD_MAX * 2, 'Password is too long');

let common: Set<string> | null = null;

/** ~92k most-used passwords (see data/README.md), loaded once on first use. */
function commonPasswords(): Set<string> {
  if (!common) {
    // src/lib or dist/lib -> api/data
    const raw = gunzipSync(readFileSync(new URL('../../data/common-passwords.txt.gz', import.meta.url))).toString('utf8');
    common = new Set(raw.split('\n').filter(Boolean));
  }
  return common;
}

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };
const unleet = (s: string) => s.replace(/[013457@$!]/g, (ch) => LEET[ch] ?? ch);
/** "Summer2026!!" -> "summer": the part people dress up with digits and symbols. */
const core = (s: string) => s.replace(/^[^a-z]+|[^a-z]+$/g, '');

function isCommon(lower: string): boolean {
  const list = commonPasswords();
  const variants = [lower, core(lower), unleet(lower), core(unleet(lower)), unleet(core(lower))];
  return variants.some((v) => v.length >= 6 && list.has(v));
}

/** abcdef..., 123456..., 987654..., or one short chunk repeated (abcabcabc, 12121212). */
const SEQUENCES = ['01234567890123456789', '98765432109876543210', 'abcdefghijklmnopqrstuvwxyz', 'zyxwvutsrqponmlkjihgfedcba', 'qwertyuiopasdfghjklzxcvbnm', '1qaz2wsx3edc4rfv5tgb6yhn7ujm8ik9ol0p'];

function isPattern(lower: string): boolean {
  if (new Set(lower).size < 5) return true;
  if (SEQUENCES.some((seq) => seq.includes(lower))) return true;
  const steps = new Set<number>();
  for (let i = 1; i < lower.length; i++) steps.add(lower.charCodeAt(i) - lower.charCodeAt(i - 1));
  if (steps.size === 1 && [1, -1, 0].includes([...steps][0]!)) return true;
  return /^(.{1,4})\1+.{0,3}$/.test(lower);
}

/** Words that make a password guessable for this account: the email's name and the app's own names. */
function personalWords(email?: string): string[] {
  const words = ['kairo', 'nitara', 'nitaraatech', 'password'];
  const local = email?.split('@')[0]?.toLowerCase() ?? '';
  for (const part of [local, ...local.split(/[^a-z]+/)]) if (part.length >= 3) words.push(part.replace(/[^a-z0-9]/g, ''));
  return [...new Set(words.filter((w) => w.length >= 3))].sort((a, b) => b.length - a.length);
}

/**
 * Why a new password isn't good enough, as a message for the person, or null when it is fine.
 * `email` is the account's address, so the password can't just be built from it.
 */
export function passwordProblem(password: string, email?: string): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters`;
  if (password.length > PASSWORD_MAX || Buffer.byteLength(password) > PASSWORD_MAX_BYTES) return `Use at most ${PASSWORD_MAX} characters`;
  const lower = password.toLowerCase();
  if (isPattern(lower)) return 'Too predictable. Avoid repeated characters and sequences like 12345 or abcde';
  if (isCommon(lower)) return 'This password is too common. A few random words together work well';
  let rest = lower;
  for (const w of personalWords(email)) rest = rest.split(w).join('');
  if (rest !== lower) {
    const left = rest.replace(/[^a-z0-9]/g, '');
    if (left.length < 6 || isPattern(left) || isCommon(rest)) return "Don't build your password from your email or the app's name";
  }
  return null;
}
