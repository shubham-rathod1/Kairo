import { describe, expect, it } from 'vitest';

import { trimWords } from './text.js';

describe('trimWords', () => {
  it('leaves short text alone, without an ellipsis', () => {
    expect(trimWords('  Walk 30 minutes  ', 60)).toBe('Walk 30 minutes');
    expect(trimWords('x'.repeat(60), 60)).toBe('x'.repeat(60));
  });

  it('cuts at a word boundary and marks the cut (the "300,0" slip)', () => {
    const m = '1 year: Accumulate 192,000 ₹; continue saving 16,000 ₹ each month to reach 300,000 ₹';
    const out = trimWords(m, 80);
    expect(out.length).toBeLessThanOrEqual(80);
    expect(out.endsWith('…')).toBe(true);
    expect(out).not.toContain('300,0');
    expect(m.startsWith(out.slice(0, -1))).toBe(true);
  });

  it('drops trailing punctuation before the ellipsis and hard-cuts one long word', () => {
    expect(trimWords('Save money, every single month, without fail', 20)).toBe('Save money, every…');
    expect(trimWords('a'.repeat(30), 10)).toBe(`${'a'.repeat(9)}…`);
  });
});
