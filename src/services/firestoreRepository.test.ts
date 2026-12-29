import { describe, expect, it } from 'vitest';
import { chunkOperations, stripUndefinedFields } from './firestoreRepository';

describe('firestoreRepository helpers', () => {
  it('strips undefined fields so Firestore set/batch writes never fail', () => {
    const cleaned = stripUndefinedFields({
      id: 'settle-1',
      amountPaise: 50_000,
      note: undefined,
      date: '2026-12-29',
    });

    expect(cleaned).toEqual({
      id: 'settle-1',
      amountPaise: 50_000,
      date: '2026-12-29',
    });
    expect('note' in cleaned).toBe(false);
  });

  it('preserves null, false, and 0 values when stripping undefined', () => {
    const cleaned = stripUndefinedFields({
      a: null,
      b: false,
      c: 0,
      d: '',
      e: undefined,
    });

    expect(cleaned).toEqual({ a: null, b: false, c: 0, d: '' });
  });

  it('chunks operations safely under Firestore batch limits', () => {
    const items = Array.from({ length: 850 }, (_, index) => index);
    const chunks = chunkOperations(items, 400);

    expect(chunks).toHaveLength(3);
    expect(chunks[0]).toHaveLength(400);
    expect(chunks[1]).toHaveLength(400);
    expect(chunks[2]).toHaveLength(50);
  });

  it('rejects non-positive chunk sizes', () => {
    expect(() => chunkOperations([1, 2, 3], 0)).toThrow(RangeError);
    expect(() => chunkOperations([1, 2, 3], -5)).toThrow(RangeError);
  });
});
