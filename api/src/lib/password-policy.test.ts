import { describe, expect, it } from 'vitest';

import { passwordProblem } from './password-policy.js';

describe('passwordProblem', () => {
  it('accepts long, uncommon passwords and passphrases', () => {
    for (const ok of ['correct-horse-1', 'river lamp orbit', 'Tq9#mZ2v!LpX', 'मेरा पासवर्ड बहुत लंबा है']) expect(passwordProblem(ok, 'sam@kairo.test')).toBeNull();
  });

  it('needs at least 10 characters and caps the length', () => {
    expect(passwordProblem('Tq9#mZ2v!')).toMatch(/at least 10/);
    expect(passwordProblem('x'.repeat(129))).toMatch(/at most 128/);
    // 128 characters but far over the byte cap (each emoji is 4 bytes).
    expect(passwordProblem('😀'.repeat(70))).toMatch(/at most 128/);
  });

  it('refuses common passwords, also dressed up with digits, symbols or leetspeak', () => {
    for (const weak of ['password1234', 'qwertyuiop', 'iloveyou2026!', 'P@ssw0rd2026', 'Football123!', '1q2w3e4r5t', 'sunshine!!!!', 'M0nkey123456']) {
      expect(passwordProblem(weak), weak).not.toBeNull();
    }
  });

  it('refuses sequences and repeats', () => {
    for (const weak of ['aaaaaaaaaaaa', '1234567890', 'abcdefghijk', '9876543210', 'abcabcabcabc', '1212121212']) {
      expect(passwordProblem(weak), weak).toMatch(/predictable|common/);
    }
  });

  it('refuses passwords built from the email or the app name', () => {
    expect(passwordProblem('shubham2026!!', 'shubham.r@gmail.com')).toMatch(/email|common/);
    expect(passwordProblem('kairo1234567')).not.toBeNull();
    expect(passwordProblem('Nitara@2026')).not.toBeNull();
    // The email name inside an otherwise strong password is fine.
    expect(passwordProblem('shubham-lifts-cedar-boats', 'shubham@gmail.com')).toBeNull();
  });
});
