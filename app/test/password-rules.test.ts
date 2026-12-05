// Run with `pnpm test` (node --test). The typing hint for new passwords, matching the server's rules.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { passwordIssue } from '../src/lib/password-rules.ts';

describe('new password hint', () => {
  it('accepts long passwords and passphrases', () => {
    for (const ok of ['correct-horse-1', 'river lamp orbit', 'Tq9#mZ2v!LpX']) assert.equal(passwordIssue(ok, 'sam@x.com'), undefined);
  });
  it('asks for 10 characters and caps at 128', () => {
    assert.match(passwordIssue('short-one')!, /10 characters/);
    assert.match(passwordIssue('x'.repeat(129))!, /128/);
  });
  it('flags repeats and sequences', () => {
    for (const weak of ['aaaaaaaaaaaa', '1234567890', 'abcabcabcabc']) assert.match(passwordIssue(weak)!, /predictable/);
  });
  it('flags passwords built from the email or the app name', () => {
    assert.ok(passwordIssue('shubham2026!!', 'shubham@gmail.com'));
    assert.ok(passwordIssue('kairo1234567'));
    assert.equal(passwordIssue('shubham-lifts-cedar-boats', 'shubham@gmail.com'), undefined);
  });
});
