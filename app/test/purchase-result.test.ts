// Run with `pnpm test` (node --test). Covers what the paywall says for each Google Play outcome.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { playSubscriptionsUrl, proStatusLine, purchaseOutcome } from '../src/lib/purchase-result.ts';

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

describe('proStatusLine', () => {
  it('says renewing for a running subscription and a plain line for a manual grant', () => {
    assert.equal(proStatusLine({ willRenew: true, billingIssue: false }, '5 January'), 'Every AI feature is on until 5 January, renewing automatically.');
    assert.equal(proStatusLine(null, null), 'Every AI feature is on.');
  });
  it('tells a cancelled subscriber Pro stays until the end and no more charges come', () => {
    const line = proStatusLine({ willRenew: false, billingIssue: false }, '5 January');
    assert.match(line, /until 5 January/);
    assert.match(line, /cancelled/);
    assert.doesNotMatch(line, /renewing/);
  });
  it('puts a failed payment first, naming the store', () => {
    const line = proStatusLine({ willRenew: true, billingIssue: true }, '5 January', 'the App Store');
    assert.match(line, /^the App Store could not take your last payment/);
    assert.match(line, /after 5 January/);
  });
});
