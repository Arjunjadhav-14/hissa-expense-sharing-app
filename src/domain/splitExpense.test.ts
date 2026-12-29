import { describe, expect, it } from 'vitest';
import { buildExactExpenseShares, isExactSplitEqual, splitExpenseEqually } from './splitExpense';

describe('splitExpenseEqually', () => {
  it('splits ₹2,500 among 3 participants with deterministic remainder distribution', () => {
    const shares = splitExpenseEqually(250_000, ['p1', 'p2', 'p3']);

    expect(shares).toEqual([
      { memberId: 'p1', sharePaise: 83_334 },
      { memberId: 'p2', sharePaise: 83_333 },
      { memberId: 'p3', sharePaise: 83_333 },
    ]);

    const total = shares.reduce((sum, item) => sum + item.sharePaise, 0);
    expect(total).toBe(250_000);
  });

  it('produces identical allocations regardless of input participant order', () => {
    const first = splitExpenseEqually(100, ['c', 'a', 'b']);
    const second = splitExpenseEqually(100, ['b', 'c', 'a']);
    const third = splitExpenseEqually(100, ['a', 'b', 'c']);

    expect(first).toEqual([
      { memberId: 'a', sharePaise: 34 },
      { memberId: 'b', sharePaise: 33 },
      { memberId: 'c', sharePaise: 33 },
    ]);
    expect(second).toEqual(first);
    expect(third).toEqual(first);
  });

  it('distributes multiple remainder paise across the first sorted participants', () => {
    const shares = splitExpenseEqually(1000, ['m1', 'm2', 'm3']);

    expect(shares).toEqual([
      { memberId: 'm1', sharePaise: 334 },
      { memberId: 'm2', sharePaise: 333 },
      { memberId: 'm3', sharePaise: 333 },
    ]);

    const sharesWithTwoRemainder = splitExpenseEqually(1001, ['m1', 'm2', 'm3']);
    expect(sharesWithTwoRemainder).toEqual([
      { memberId: 'm1', sharePaise: 334 },
      { memberId: 'm2', sharePaise: 334 },
      { memberId: 'm3', sharePaise: 333 },
    ]);
  });

  it('handles exact division with zero remainder', () => {
    const shares = splitExpenseEqually(300_000, ['a', 'b', 'c']);
    expect(shares).toEqual([
      { memberId: 'a', sharePaise: 100_000 },
      { memberId: 'b', sharePaise: 100_000 },
      { memberId: 'c', sharePaise: 100_000 },
    ]);
  });

  it('handles single participant', () => {
    expect(splitExpenseEqually(12345, ['solo'])).toEqual([
      { memberId: 'solo', sharePaise: 12345 },
    ]);
  });

  it('handles zero amount expense', () => {
    expect(splitExpenseEqually(0, ['a', 'b'])).toEqual([
      { memberId: 'a', sharePaise: 0 },
      { memberId: 'b', sharePaise: 0 },
    ]);
  });

  it('handles very small amounts where fewer paise than participants exist', () => {
    expect(splitExpenseEqually(2, ['d', 'b', 'c', 'a'])).toEqual([
      { memberId: 'a', sharePaise: 1 },
      { memberId: 'b', sharePaise: 1 },
      { memberId: 'c', sharePaise: 0 },
      { memberId: 'd', sharePaise: 0 },
    ]);
  });

  it('rejects floating-point, negative, or non-safe integer amounts', () => {
    expect(() => splitExpenseEqually(100.5, ['a', 'b'])).toThrow(RangeError);
    expect(() => splitExpenseEqually(-100, ['a', 'b'])).toThrow(RangeError);
    expect(() => splitExpenseEqually(Number.NaN, ['a', 'b'])).toThrow(RangeError);
    expect(() => splitExpenseEqually(Number.POSITIVE_INFINITY, ['a', 'b'])).toThrow(RangeError);
  });

  it('rejects empty, blank, or duplicate participant IDs', () => {
    expect(() => splitExpenseEqually(100, [])).toThrow();
    expect(() => splitExpenseEqually(100, ['a', ''])).toThrow();
    expect(() => splitExpenseEqually(100, ['a', '   '])).toThrow();
    expect(() => splitExpenseEqually(100, ['a', 'b', 'a'])).toThrow();
  });
});

describe('buildExactExpenseShares', () => {
  it('builds exact whole-rupee shares that sum to the total', () => {
    expect(
      buildExactExpenseShares(100_00, ['a', 'b', 'c'], { a: 50_00, b: 30_00, c: 20_00 }),
    ).toEqual([
      { memberId: 'a', sharePaise: 50_00 },
      { memberId: 'b', sharePaise: 30_00 },
      { memberId: 'c', sharePaise: 20_00 },
    ]);
  });

  it('rejects shares that do not sum to the total amount', () => {
    expect(() =>
      buildExactExpenseShares(100_00, ['a', 'b'], { a: 50_00, b: 40_00 }),
    ).toThrow(/must add up/i);
  });

  it('rejects non-whole-rupee or non-positive shares', () => {
    expect(() =>
      buildExactExpenseShares(100_00, ['a', 'b'], { a: 50_50, b: 49_50 }),
    ).toThrow(/whole rupees/i);
    expect(() =>
      buildExactExpenseShares(100_00, ['a', 'b'], { a: 0, b: 100_00 }),
    ).toThrow(/greater than zero/i);
  });

  it('rejects missing or extra participant shares', () => {
    expect(() => buildExactExpenseShares(100_00, ['a', 'b'], { a: 100_00 })).toThrow();
    expect(() =>
      buildExactExpenseShares(100_00, ['a'], { a: 50_00, b: 50_00 }),
    ).toThrow();
  });
});

describe('isExactSplitEqual', () => {
  it('detects when stored participants match an equal split', () => {
    const participants = splitExpenseEqually(100_00, ['b', 'a']);
    expect(isExactSplitEqual(100_00, ['a', 'b'], participants)).toBe(true);
    expect(isExactSplitEqual(100_00, ['a', 'b'], [{ memberId: 'a', sharePaise: 70_00 }, { memberId: 'b', sharePaise: 30_00 }])).toBe(false);
  });
});
