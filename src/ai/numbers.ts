/**
 * The model writes words, the app owns numbers. These helpers find every number a model wrote
 * (₹26,000 · 26k · 1.5 lakh · 2 crore · 41%) so it can be checked against figures the rules worked out.
 */

const UNIT: Record<string, number> = { k: 1e3, thousand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, l: 1e5, cr: 1e7, crore: 1e7, crores: 1e7, m: 1e6, million: 1e6 };

/** money: written as an amount (₹, Rs, INR, rupees, lakh, crore), not a count like "5,000 steps" or "a 5k run". */
const MONEY_UNITS = new Set(['lakh', 'lakhs', 'lac', 'lacs', 'cr', 'crore', 'crores', 'rupees']);

export type Found = { value: number; pct: boolean; money: boolean; raw: string };

export function numbersIn(text: string): Found[] {
  const out: Found[] = [];
  const re = /(₹|rs\.?\s?|inr\s?)?(\d[\d,]*(?:\.\d+)?)\s*(%|percent\b|k\b|thousand\b|lakhs?\b|lacs?\b|l\b|cr\b|crores?\b|m\b|million\b|rupees\b)?/gi;
  for (const m of text.matchAll(re)) {
    const n = Number(m[2]!.replaceAll(',', ''));
    if (!Number.isFinite(n)) continue;
    const unit = m[3]?.toLowerCase();
    const pct = unit === '%' || unit === 'percent';
    out.push({ value: pct || !unit ? n : n * (UNIT[unit] ?? 1), pct, money: Boolean(m[1]) || MONEY_UNITS.has(unit ?? ''), raw: m[0].trim() });
  }
  return out;
}

const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * 0.02);

/**
 * True when every number in the text is a small count (0 to 60, e.g. "3 days a week", "30 minutes") or matches one
 * of the allowed figures within 2%. Percentages must match an allowed percentage exactly.
 */
export function numbersFit(text: string, allowed: { amounts: number[]; percents: number[] }): boolean {
  return numbersIn(text).every((f) => {
    if (f.pct) return allowed.percents.some((p) => Math.round(f.value) === Math.round(p));
    if (f.value <= 60) return true;
    return allowed.amounts.some((a) => close(f.value, a));
  });
}

/** The largest amount of money written in a text (₹50,000 · 3 lakh · 20k), or 0. */
export function largestAmount(text: string): number {
  return numbersIn(text)
    .filter((f) => f.money)
    .reduce((m, f) => Math.max(m, f.value), 0);
}
