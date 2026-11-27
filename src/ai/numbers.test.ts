import { describe, expect, it } from 'vitest';

import { largestAmount, numbersFit, numbersIn } from './numbers.js';

describe('numbers the model wrote', () => {
  it('reads Indian amounts and percentages', () => {
    expect(numbersIn('₹26,000 spent, 41% of budget, 1.5 lakh goal, 26k so far').map((f) => [f.value, f.pct])).toEqual([
      [26000, false],
      [41, true],
      [150000, false],
      [26000, false],
    ]);
  });

  it('rejects a percentage the rules did not produce (the 26% slip)', () => {
    const allowed = { amounts: [26000, 64000], percents: [41, 54] };
    expect(numbersFit("You're on track, spending just 26% of your budget so far.", allowed)).toBe(false);
    expect(numbersFit('You have spent ₹26,000, 41% of your ₹64,000 budget.', allowed)).toBe(true);
    expect(numbersFit('Cook at home 3 days a week and walk 30 minutes.', allowed)).toBe(true);
    expect(numbersFit('Save ₹5,000 more.', allowed)).toBe(false);
  });

  it('checks day counts against the days actually left (the 27 days slip)', () => {
    const allowed = { amounts: [38000, 9500], percents: [41], days: [4] };
    expect(numbersFit('You have ₹38,000 left, enough for 27 days at ₹9,500/day.', allowed)).toBe(false);
    expect(numbersFit('You have ₹38,000 left: ₹9,500/day for the last 4 days.', allowed)).toBe(true);
    expect(numbersFit('Cook at home 3 days a week and read 20 pages.', allowed)).toBe(true);
    expect(numbersFit('Spend 45 on snacks.', allowed)).toBe(false);
  });

  it('counts only money as money', () => {
    expect(largestAmount('1 year: ₹300,000 saved')).toBe(300000);
    expect(largestAmount('Save 3 lakh')).toBe(300000);
    expect(largestAmount('Walk 10,000 steps and run a 5k')).toBe(0);
  });
});
