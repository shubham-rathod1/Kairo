// Run with `pnpm test` (node --test). Covers the first-run guide's step order and placement.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TOUR_STEPS, stepAfter, tooltipPlacement, type TourTarget } from '../src/lib/tour.ts';

const all = () => true;

describe('guided tour', () => {
  it('walks every step in order, then ends', () => {
    const seen: string[] = [];
    let i = stepAfter(-1, all);
    while (i !== null) {
      seen.push(TOUR_STEPS[i]!.target);
      i = stepAfter(i, all);
    }
    assert.deepEqual(seen, ['level', 'today', 'quest', 'journal', 'tabs', 'next']);
  });

  it('skips a step whose target is not on screen, but never the tab bar', () => {
    const missing = new Set<TourTarget>(['quest', 'tabs']);
    const has = (t: TourTarget) => !missing.has(t);
    assert.equal(TOUR_STEPS[stepAfter(1, has)!]!.target, 'journal');
    assert.equal(TOUR_STEPS[stepAfter(3, has)!]!.target, 'tabs');
    assert.equal(stepAfter(4, () => false), null);
  });

  it('puts the tooltip under targets in the top half, above the rest', () => {
    assert.equal(tooltipPlacement({ y: 100, height: 200 }, 800), 'below');
    assert.equal(tooltipPlacement({ y: 700, height: 80 }, 800), 'above');
  });
});

describe('streak copy', async () => {
  const { streakLabel } = await import('../src/lib/progress.ts');
  it('never reads like a failure on day one', () => {
    assert.equal(streakLabel(0), 'Start a streak today');
    assert.equal(streakLabel(3), '3 day streak');
  });
});
