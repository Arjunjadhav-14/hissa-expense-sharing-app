import { describe, expect, it } from 'vitest';
import { calcDisplayPerPersonPaise, formatInr, splitPaiseParts } from './formatCurrency';

describe('formatCurrency', () => {
  it('formats standard Indian rupee amounts using integer paise', () => {
    expect(formatInr(742_200)).toBe('₹7,422.00');
    expect(formatInr(742_200, { showDecimals: false })).toBe('₹7,422');
    expect(formatInr(247_400)).toBe('₹2,474.00');
    expect(formatInr(12_345_678)).toBe('₹1,23,456.78');
  });

  it('splits rupees and paise parts cleanly', () => {
    expect(splitPaiseParts(85_333)).toEqual({ sign: '', rupees: '853', paise: '33' });
    expect(splitPaiseParts(0)).toEqual({ sign: '', rupees: '0', paise: '00' });
    expect(splitPaiseParts(-505)).toEqual({ sign: '-', rupees: '5', paise: '05' });
  });

  it('calculates per-person display amounts matching reference screenshot values', () => {
    expect(formatInr(calcDisplayPerPersonPaise(256_000, 3))).toBe('₹853.33');
    expect(formatInr(calcDisplayPerPersonPaise(36_200, 3))).toBe('₹120.67');
    expect(formatInr(calcDisplayPerPersonPaise(290_000, 3))).toBe('₹966.67');
    expect(formatInr(calcDisplayPerPersonPaise(62_000, 3))).toBe('₹206.67');
    expect(formatInr(calcDisplayPerPersonPaise(98_000, 3))).toBe('₹326.67');
    expect(formatInr(calcDisplayPerPersonPaise(742_200, 3))).toBe('₹2,474.00');
  });

  it('rejects non-integer paise or invalid people counts', () => {
    expect(() => formatInr(10.5)).toThrow(RangeError);
    expect(() => calcDisplayPerPersonPaise(1000, 0)).toThrow(RangeError);
    expect(() => calcDisplayPerPersonPaise(1000, -2)).toThrow(RangeError);
  });
});
