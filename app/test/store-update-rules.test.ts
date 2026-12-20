// Run with `pnpm test` (node --test). When Kairo asks to be updated from Google Play.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decideStoreUpdate, shouldAutoPrompt, SOFT_REPROMPT_MS } from '../src/lib/store-update-rules.ts';

const play = (storeVersion: string | null, extra = {}) => ({ updateAvailable: true, storeVersion, immediateAllowed: true, flexibleAllowed: true, ...extra });

describe('decideStoreUpdate', () => {
  it('nothing on Play and no minimum: no prompt', () => {
    assert.deepEqual(decideStoreUpdate('12', 0, { updateAvailable: false }), { kind: 'none' });
    assert.deepEqual(decideStoreUpdate('12', 0, null), { kind: 'none' });
  });

  it('a newer build on Play: a soft prompt with its version', () => {
    assert.deepEqual(decideStoreUpdate('12', 0, play('14')), { kind: 'soft', version: 14 });
    assert.deepEqual(decideStoreUpdate(12, undefined, play(null)), { kind: 'soft', version: null });
  });

  it('Play reporting the build already installed is not an update', () => {
    assert.deepEqual(decideStoreUpdate('14', 0, play('14')), { kind: 'none' });
  });

  it('older than the server minimum: forced, through Play when it can', () => {
    assert.deepEqual(decideStoreUpdate('12', 13, play('14')), { kind: 'force', viaPlay: true });
    assert.deepEqual(decideStoreUpdate('12', 13, play('14', { immediateAllowed: false })), { kind: 'force', viaPlay: false });
  });

  it('forced even when Play has not offered the build yet (opens the store page)', () => {
    assert.deepEqual(decideStoreUpdate('12', 13, null), { kind: 'force', viaPlay: false });
    assert.deepEqual(decideStoreUpdate('12', '13', { updateAvailable: false }), { kind: 'force', viaPlay: false });
  });

  it('at or above the minimum is never forced', () => {
    assert.deepEqual(decideStoreUpdate('13', 13, null), { kind: 'none' });
    assert.deepEqual(decideStoreUpdate('13', 13, play('15')), { kind: 'soft', version: 15 });
  });

  it('an unknown build (web, dev client, odd value) never prompts', () => {
    for (const b of [null, undefined, '', 'abc', '1.0.0', 0, -3]) assert.deepEqual(decideStoreUpdate(b, 99, play('100')), { kind: 'none' }, String(b));
  });

  it('a bad minimum from the server forces nobody', () => {
    for (const m of [null, 'x', -1, 1.5]) assert.deepEqual(decideStoreUpdate('12', m, null), { kind: 'none' }, String(m));
  });
});

describe('shouldAutoPrompt', () => {
  const now = 1_800_000_000_000;
  it('the first time, and for every new build', () => {
    assert.equal(shouldAutoPrompt(14, null, now), true);
    assert.equal(shouldAutoPrompt(15, { version: 14, at: now - 1000 }, now), true);
  });
  it('the same build: not again until a few days pass', () => {
    assert.equal(shouldAutoPrompt(14, { version: 14, at: now - 1000 }, now), false);
    assert.equal(shouldAutoPrompt(14, { version: 14, at: now - SOFT_REPROMPT_MS }, now), true);
  });
});
