// Run with `pnpm test` (node --test). Number fields: commas, extra points, empty and negative input.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decimalInput, parseAmount } from '../src/lib/numbers.ts';

describe('decimalInput', () => {
  it('reads a comma as the decimal point for weights', () => {
    assert.equal(decimalInput('12,5', { comma: 'decimal' }), '12.5');
  });
  it('drops thousands commas in money amounts', () => {
    assert.equal(decimalInput('1,200', { comma: 'thousands' }), '1200');
    assert.equal(decimalInput('1,00,000.50', { comma: 'thousands' }), '100000.50');
  });
  it('keeps one decimal point and caps the decimals', () => {
    assert.equal(decimalInput('60.5.2', { comma: 'decimal' }), '60.52');
    assert.equal(decimalInput('9.999', { comma: 'thousands' }), '9.99');
    assert.equal(decimalInput('72.25', { comma: 'decimal', places: 1 }), '72.2');
  });
  it('strips signs, spaces and letters', () => {
    assert.equal(decimalInput('-5 kg', { comma: 'decimal' }), '5');
    assert.equal(decimalInput('', { comma: 'decimal' }), '');
  });
});

describe('parseAmount', () => {
  it('turns empty, junk and negative into 0', () => {
    assert.equal(parseAmount(''), 0);
    assert.equal(parseAmount('.'), 0);
    assert.equal(parseAmount('-3'), 0);
    assert.equal(parseAmount('1e999'), 0);
  });
  it('parses decimals', () => {
    assert.equal(parseAmount('12.5'), 12.5);
    assert.equal(parseAmount('12,5'), 12.5);
  });
});
