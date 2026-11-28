// Run with `pnpm test` (node --test). Regression: a session that expires on its own must not wipe unsynced logs.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mustClearForSignIn } from '../src/lib/session-owner.ts';

describe('whose data is on this phone', () => {
  it('keeps the data when the same account signs back in', () => {
    assert.equal(mustClearForSignIn('u1', 'u1'), false);
  });
  it('clears it when a different account signs in', () => {
    assert.equal(mustClearForSignIn('u1', 'u2'), true);
  });
  it('keeps it on a phone that never recorded an owner (existing installs)', () => {
    assert.equal(mustClearForSignIn(null, 'u1'), false);
  });
});
