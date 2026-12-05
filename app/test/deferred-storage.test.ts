// Run with `pnpm test` (node --test). Saves are written a moment later in one batch, never lost in between.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createDeferredStorage } from '../src/lib/deferred-storage.ts';

function memory() {
  const data = new Map<string, string>();
  let writes = 0;
  return {
    data,
    writes: () => writes,
    backend: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => {
        writes++;
        data.set(k, v);
      },
      removeItem: (k: string) => {
        data.delete(k);
      },
    },
  };
}

describe('deferred persist storage', () => {
  it('coalesces many changes into one write per store', () => {
    const m = memory();
    const timers: (() => void)[] = [];
    const d = createDeferredStorage(m.backend, 400, (fn) => timers.push(fn));
    for (let i = 0; i < 50; i++) d.storage.setItem('kairo-logs', { state: { n: i }, version: 1 });
    d.storage.setItem('kairo-items', { state: { a: 1 }, version: 1 });
    assert.equal(m.writes(), 0, 'nothing is written on the tap itself');
    assert.equal(timers.length, 1, 'one flush is scheduled');
    timers[0]();
    assert.equal(m.writes(), 2);
    assert.deepEqual(JSON.parse(m.data.get('kairo-logs')!), { state: { n: 49 }, version: 1 });
  });

  it('reads the pending value before it is written', () => {
    const m = memory();
    m.data.set('kairo-water', JSON.stringify({ state: { glasses: 1 }, version: 1 }));
    const d = createDeferredStorage(m.backend, 400, () => {});
    assert.deepEqual(d.storage.getItem('kairo-water'), { state: { glasses: 1 }, version: 1 });
    d.storage.setItem('kairo-water', { state: { glasses: 2 }, version: 1 });
    assert.deepEqual(d.storage.getItem('kairo-water'), { state: { glasses: 2 }, version: 1 });
    assert.equal(d.storage.getItem('missing'), null);
  });

  it('flushes on demand and a remove drops the pending write', () => {
    const m = memory();
    const d = createDeferredStorage(m.backend, 400, () => {});
    d.storage.setItem('a', { state: 1, version: 1 });
    d.storage.setItem('b', { state: 2, version: 1 });
    d.storage.removeItem('b');
    d.flush();
    assert.ok(m.data.has('a'));
    assert.ok(!m.data.has('b'));
    assert.equal(d.pendingCount(), 0);
  });

  it('keeps a value whose write failed for the next flush', () => {
    const m = memory();
    let fail = true;
    const d = createDeferredStorage(
      { ...m.backend, setItem: (k: string, v: string) => (fail ? (() => { throw new Error('disk full'); })() : m.backend.setItem(k, v)) },
      400,
      () => {},
    );
    d.storage.setItem('a', { state: 1, version: 1 });
    d.flush();
    assert.equal(d.pendingCount(), 1);
    fail = false;
    d.flush();
    assert.deepEqual(JSON.parse(m.data.get('a')!), { state: 1, version: 1 });
  });
});
