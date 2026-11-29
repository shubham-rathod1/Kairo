/**
 * Typed numbers. Pure and import-free so it runs under `node --test` (see test/numbers.test.ts).
 */

/**
 * Clean a number field as the user types: digits and one decimal point, at most `places` decimals.
 * Many Android keyboards type "," on a decimal pad, so for weights and grams a comma is the decimal
 * point (12,5 kg is 12.5, not 125). Money amounts are typed with thousands commas (1,200), so there a
 * comma is dropped.
 */
export function decimalInput(v: string, opts: { comma: 'decimal' | 'thousands'; places?: number }): string {
  const places = opts.places ?? 2;
  const s = (opts.comma === 'decimal' ? v.replace(/,/g, '.') : v.replace(/,/g, '')).replace(/[^0-9.]/g, '');
  const dot = s.indexOf('.');
  if (dot < 0) return s;
  return `${s.slice(0, dot)}.${s
    .slice(dot + 1)
    .replace(/\./g, '')
    .slice(0, places)}`;
}

/** Parse a cleaned number field; empty, invalid or negative becomes 0. */
export function parseAmount(v: string): number {
  const n = Number(v.replace(/,/g, '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
