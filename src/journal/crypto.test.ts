import { describe, expect, it } from 'vitest';

import { open, seal } from './crypto.js';

describe('journal encryption', () => {
  it('round-trips, uses a fresh IV each time, and detects tampering', () => {
    const a = seal('Slept badly. Still trained. आज अच्छा दिन था.');
    const b = seal('Slept badly. Still trained. आज अच्छा दिन था.');
    expect(a).not.toBe(b);
    expect(a).not.toContain('Slept');
    expect(open(a)).toBe('Slept badly. Still trained. आज अच्छा दिन था.');
    const [id, iv, body] = a.split(':');
    const flipped = Buffer.from(body!, 'base64');
    flipped[0]! ^= 1;
    expect(() => open(`${id}:${iv}:${flipped.toString('base64')}`)).toThrow();
  });
});
