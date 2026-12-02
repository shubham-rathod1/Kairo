// Run with `pnpm test` (node --test). Covers what the paywall says for each Google Play outcome.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { playSubscriptionsUrl, purchaseOutcome } from '../src/lib/purchase-result.ts';

describe('purchaseOutcome', () => {
  it('treats backing out of the store sheet as a cancel, not an error', () => {
    assert.equal(purchaseOutcome({ userCancelled: true, code: '1' }), 'cancelled');
    assert.equal(purchaseOutcome({ code: '1' }), 'cancelled');
  });
  it('knows pending payments (UPI, cash) and already-owned plans', () => {
    assert.equal(purchaseOutcome({ code: '20' }), 'pending');
    assert.equal(purchaseOutcome({ code: '6' }), 'owned');
  });
  it('gives a plain message for every other failure, always saying nothing was charged where true', () => {
    for (const code of ['10', '35']) assert.match((purchaseOutcome({ code }) as { message: string }).message, /internet/);
    assert.match((purchaseOutcome({ code: '2' }) as { message: string }).message, /not been charged/);
    assert.match((purchaseOutcome({ code: '13' }) as { message: string }).message, /another Kairo account/);
    assert.match((purchaseOutcome({ code: '999' }) as { message: string }).message, /not been charged/);
    assert.match((purchaseOutcome(undefined) as { message: string }).message, /not been charged/);
  });
});

describe('playSubscriptionsUrl', () => {
  it('links to the plan, dropping the base plan part of the id', () => {
    assert.equal(playSubscriptionsUrl('com.nitara.kairo', 'kairo_pro:monthly'), 'https://play.google.com/store/account/subscriptions?sku=kairo_pro&package=com.nitara.kairo');
    assert.equal(playSubscriptionsUrl('com.nitara.kairo'), 'https://play.google.com/store/account/subscriptions?package=com.nitara.kairo');
  });
});
