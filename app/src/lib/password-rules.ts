/**
 * The password rules the app can check while typing. They mirror the server's
 * (api/src/lib/password-policy.ts): at least 10 characters, at most 128, no repeats or simple sequences,
 * not built from the email or the app's name. The server also refuses common passwords from a list,
 * and its message is shown when that happens. Pure and import-free.
 */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

/** Shown under an empty new-password field. */
export const PASSWORD_HINT = `At least ${PASSWORD_MIN} characters. A few random words together work well.`;

const SEQUENCES = ['01234567890123456789', '98765432109876543210', 'abcdefghijklmnopqrstuvwxyz', 'zyxwvutsrqponmlkjihgfedcba', 'qwertyuiopasdfghjklzxcvbnm', '1qaz2wsx3edc4rfv5tgb6yhn7ujm8ik9ol0p'];

function isPattern(lower: string): boolean {
  if (new Set(lower).size < 5) return true;
  if (SEQUENCES.some((seq) => seq.includes(lower))) return true;
  const steps = new Set<number>();
  for (let i = 1; i < lower.length; i++) steps.add(lower.charCodeAt(i) - lower.charCodeAt(i - 1));
  if (steps.size === 1 && [1, -1, 0].includes([...steps][0]!)) return true;
  return /^(.{1,4})\1+.{0,3}$/.test(lower);
}

function personalWords(email?: string): string[] {
  const words = ['kairo', 'nitara', 'password'];
  const local = email?.split('@')[0]?.toLowerCase() ?? '';
  for (const part of [local, ...local.split(/[^a-z]+/)]) if (part.length >= 3) words.push(part.replace(/[^a-z0-9]/g, ''));
  return [...new Set(words.filter((w) => w.length >= 3))].sort((a, b) => b.length - a.length);
}

/** What's wrong with a new password, or undefined when it looks fine (the server has the last word). */
export function passwordIssue(password: string, email?: string): string | undefined {
  if (password.length < PASSWORD_MIN) return `At least ${PASSWORD_MIN} characters`;
  if (password.length > PASSWORD_MAX) return `At most ${PASSWORD_MAX} characters`;
  const lower = password.toLowerCase();
  if (isPattern(lower)) return 'Too predictable: avoid repeats and sequences like 12345';
  let rest = lower;
  for (const w of personalWords(email)) rest = rest.split(w).join('');
  if (rest !== lower) {
    const left = rest.replace(/[^a-z0-9]/g, '');
    if (left.length < 6 || isPattern(left)) return "Don't build it from your email or the app's name";
  }
  return undefined;
}
