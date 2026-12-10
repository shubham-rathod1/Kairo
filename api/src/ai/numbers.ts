/**
 * The model writes words, the app owns numbers. These helpers find every number a model wrote
 * (₹26,000 · 26k · 1.5 lakh · 2 crore · 41%) so it can be checked against figures the rules worked out.
 */

const UNIT: Record<string, number> = { k: 1e3, thousand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, l: 1e5, cr: 1e7, crore: 1e7, crores: 1e7, m: 1e6, million: 1e6 };

/** money: written as an amount (₹ $ € £ ¥, Rs, INR, USD, rupees, dollars, lakh, crore), not a count like "5,000 steps" or "a 5k run". */
const MONEY_UNITS = new Set(['lakh', 'lakhs', 'lac', 'lacs', 'cr', 'crore', 'crores', 'rupees']);
const MONEY_WORDS = new Set(['rupees', 'rupee', 'dollars', 'dollar', 'euros', 'euro', 'pounds', 'usd', 'eur', 'gbp', 'aed', 'sgd', 'cad', 'aud', 'yen', 'bucks']);
/** "l" and "m" mean lakh and million only after a currency ("₹2 L"); "2 l water" and "1.8 m tall" are not money. */
const NEEDS_CURRENCY = new Set(['l', 'm']);

/** "4,50" and "1.234,56" are decimal commas (much of the world writes money this way); "1,50,000" and "12,500" are not. */
function parseNumber(raw: string): number {
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(raw)) return Number(raw.replaceAll('.', '').replace(',', '.'));
  if (/^\d+,\d{1,2}$/.test(raw)) return Number(raw.replace(',', '.'));
  return Number(raw.replaceAll(',', ''));
}

export type Found = { value: number; pct: boolean; money: boolean; raw: string; /** The word after the number, lower case; "/day" when written as a rate. */ next: string };

export function numbersIn(text: string): Found[] {
  const out: Found[] = [];
  const re = /(₹|\$|€|£|¥|rs\.?\s?|inr\s?|usd\s?|eur\s?|gbp\s?)?(\d{1,3}(?:\.\d{3})+,\d{1,2}(?!\d)|\d[\d,]*(?:\.\d+)?)\s*(%|percent\b|k\b|thousand\b|lakhs?\b|lacs?\b|l\b|cr\b|crores?\b|m\b|million\b|rupees\b)?(?:\s*(\/)?\s*([a-z]+))?/gi;
  for (const m of text.matchAll(re)) {
    const n = parseNumber(m[2]!);
    if (!Number.isFinite(n)) continue;
    let unit: string | undefined = m[3]?.toLowerCase();
    let next = `${m[4] ?? ''}${m[5] ?? ''}`.toLowerCase();
    if (unit && NEEDS_CURRENCY.has(unit) && !m[1]) {
      next = unit;
      unit = undefined;
    }
    const pct = unit === '%' || unit === 'percent';
    const money = Boolean(m[1]) || MONEY_UNITS.has(unit ?? '') || MONEY_WORDS.has(next);
    out.push({ value: pct || !unit ? n : n * (UNIT[unit] ?? 1), pct, money, raw: m[0].trim(), next });
  }
  return out;
}

const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * 0.02);

const TIME_COUNT = new Set(['minute', 'minutes', 'min', 'mins', 'second', 'seconds', 'hour', 'hours', 'page', 'pages', 'step', 'steps', 'km', 'rep', 'reps', 'times']);

/**
 * True when every number in the text is either one the rules produced or harmless: a percentage must
 * match an allowed one exactly; a count of days must be a week or less or an allowed day count (so
 * "enough for 27 days" fails when 4 are left); small counts up to 12, and up to 60 minutes, pages or
 * steps, are fine; anything else must match an allowed amount within 2%.
 */
export function numbersFit(text: string, allowed: { amounts: number[]; percents: number[]; days?: number[] }): boolean {
  return numbersIn(text).every((f) => {
    if (f.pct) return allowed.percents.some((p) => Math.round(f.value) === Math.round(p));
    if (f.next === 'day' || f.next === 'days') return f.value <= 7 || (allowed.days ?? []).includes(f.value);
    if (f.value <= 12 && !f.money) return true;
    if (f.value <= 60 && !f.money && TIME_COUNT.has(f.next)) return true;
    return allowed.amounts.some((a) => close(f.value, a));
  });
}

/** The largest amount of money written in a text (₹50,000 · 3 lakh · 20k), or 0. */
export function largestAmount(text: string): number {
  return numbersIn(text)
    .filter((f) => f.money)
    .reduce((m, f) => Math.max(m, f.value), 0);
}
