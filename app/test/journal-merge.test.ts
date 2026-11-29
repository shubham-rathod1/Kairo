// Run with `pnpm test` (node --test). The journal pull keeps unsent entries and drops ones deleted elsewhere.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mergeJournal } from '../src/lib/journal-merge.ts';

const e = (id: string, day: string, createdAt = 0, pending = false) => ({ id, day, createdAt, pending, text: id });

describe('mergeJournal', () => {
  it('keeps unsent entries, takes the server copy of sent ones', () => {
    const local = { a: e('a', '2026-11-29', 1, true), b: { ...e('b', '2026-11-28'), text: 'old' } };
    const out = mergeJournal(local, [e('b', '2026-11-28')], 60, []);
    assert.deepEqual(Object.keys(out).sort(), ['a', 'b']);
    assert.equal(out.b!.text, 'b');
  });

  it('drops an entry deleted on another phone', () => {
    const local = { a: e('a', '2026-11-29'), b: e('b', '2026-11-28') };
    assert.deepEqual(Object.keys(mergeJournal(local, [e('a', '2026-11-29')], 60, [])), ['a']);
  });

  it('keeps old entries beyond the page the server answered for', () => {
    const server = [e('n1', '2026-11-29'), e('n2', '2026-11-28')];
    const local = { old: e('old', '2026-01-01'), gone: e('gone', '2026-11-29', 5) };
    const out = mergeJournal(local, server, 2, []);
    assert.ok(out.old);
    assert.equal(out.gone, undefined);
  });

  it('an entry deleted here is not brought back', () => {
    assert.deepEqual(mergeJournal({}, [e('x', '2026-11-29')], 60, ['x']), {});
  });
});
