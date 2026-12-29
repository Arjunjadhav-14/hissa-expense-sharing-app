import { describe, expect, it } from 'vitest';
import { paiseToInputString, parseRupeesToPaise } from './parseAmount';

describe('parseAmount', () => {
  it('parses integer and decimal rupee strings into exact integer paise', () => {
    expect(parseRupeesToPaise('2500')).toBe(250_000);
    expect(parseRupeesToPaise('2,500.5')).toBe(250_050);
    expect(parseRupeesToPaise('₹833.34')).toBe(83_334);
    expect(parseRupeesToPaise('0.01')).toBe(1);
    expect(parseRupeesToPaise('0.10')).toBe(10);
    expect(parseRupeesToPaise('19.99')).toBe(1_999);
    expect(parseRupeesToPaise('0')).toBe(0);
  });

  it('rejects empty, negative, non-numeric, or >2 decimal inputs', () => {
    expect(() => parseRupeesToPaise('')).toThrow();
    expect(() => parseRupeesToPaise('   ')).toThrow();
    expect(() => parseRupeesToPaise('-10')).toThrow();
    expect(() => parseRupeesToPaise('12.345')).toThrow();
    expect(() => parseRupeesToPaise('abc')).toThrow();
    expect(() => parseRupeesToPaise('10.')).toThrow();
  });

  it('converts integer paise back to editable input strings', () => {
    expect(paiseToInputString(256_000)).toBe('2560');
    expect(paiseToInputString(83_334)).toBe('833.34');
    expect(paiseToInputString(5)).toBe('0.05');
    expect(paiseToInputString(0)).toBe('0');
  });
});
