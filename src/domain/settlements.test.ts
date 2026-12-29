import { describe, expect, it } from 'vitest';
import { calculateMemberBalances } from './balances';
import { calculateSettlements } from './settlements';
import { splitExpenseEqually } from './splitExpense';

describe('calculateSettlements', () => {
  it('determines who owes whom for a simple 3-person split with rounding', () => {
    const members = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const expenses = [
      {
        id: 'e1',
        amountPaise: 250_000,
        payerId: 'a',
        participants: splitExpenseEqually(250_000, ['a', 'b', 'c']),
      },
    ];

    const balances = calculateMemberBalances(members, expenses);
    const transfers = calculateSettlements(balances);

    expect(transfers).toEqual([
      { fromMemberId: 'b', toMemberId: 'a', amountPaise: 83_333 },
      { fromMemberId: 'c', toMemberId: 'a', amountPaise: 83_333 },
    ]);

    const remainingBalances = calculateMemberBalances(
      members,
      expenses,
      transfers.map((t, i) => ({ id: `s-${i}`, ...t })),
    );
    expect(remainingBalances.every((b) => b.netBalancePaise === 0)).toBe(true);
  });

  it('minimizes transfers across multiple debtors and creditors', () => {
    const transfers = calculateSettlements([
      { memberId: 'a', netBalancePaise: 100_000 },
      { memberId: 'b', netBalancePaise: 50_000 },
      { memberId: 'c', netBalancePaise: -80_000 },
      { memberId: 'd', netBalancePaise: -70_000 },
    ]);

    expect(transfers).toEqual([
      { fromMemberId: 'c', toMemberId: 'a', amountPaise: 80_000 },
      { fromMemberId: 'd', toMemberId: 'a', amountPaise: 20_000 },
      { fromMemberId: 'd', toMemberId: 'b', amountPaise: 50_000 },
    ]);
  });

  it('returns empty transfers when all members are settled', () => {
    expect(
      calculateSettlements([
        { memberId: 'a', netBalancePaise: 0 },
        { memberId: 'b', netBalancePaise: 0 },
      ]),
    ).toEqual([]);
  });

  it('returns empty transfers for circular equal debts', () => {
    const members = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const expenses = [
      {
        id: 'e1',
        amountPaise: 10_000,
        payerId: 'a',
        participants: [{ memberId: 'b', sharePaise: 10_000 }],
      },
      {
        id: 'e2',
        amountPaise: 10_000,
        payerId: 'b',
        participants: [{ memberId: 'c', sharePaise: 10_000 }],
      },
      {
        id: 'e3',
        amountPaise: 10_000,
        payerId: 'c',
        participants: [{ memberId: 'a', sharePaise: 10_000 }],
      },
    ];

    const balances = calculateMemberBalances(members, expenses);
    expect(calculateSettlements(balances)).toEqual([]);
  });

  it('is deterministic regardless of input ordering', () => {
    const first = calculateSettlements([
      { memberId: 'z', netBalancePaise: -500 },
      { memberId: 'a', netBalancePaise: -500 },
      { memberId: 'm', netBalancePaise: 500 },
      { memberId: 'b', netBalancePaise: 500 },
    ]);
    const second = calculateSettlements([
      { memberId: 'b', netBalancePaise: 500 },
      { memberId: 'a', netBalancePaise: -500 },
      { memberId: 'z', netBalancePaise: -500 },
      { memberId: 'm', netBalancePaise: 500 },
    ]);

    expect(first).toEqual([
      { fromMemberId: 'a', toMemberId: 'b', amountPaise: 500 },
      { fromMemberId: 'z', toMemberId: 'm', amountPaise: 500 },
    ]);
    expect(second).toEqual(first);
  });

  it('rejects unbalanced net balances that do not sum to zero', () => {
    expect(() =>
      calculateSettlements([
        { memberId: 'a', netBalancePaise: 100 },
        { memberId: 'b', netBalancePaise: -99 },
      ]),
    ).toThrow();
  });

  it('rejects floating-point net balances and duplicate member IDs', () => {
    expect(() =>
      calculateSettlements([
        { memberId: 'a', netBalancePaise: 10.5 },
        { memberId: 'b', netBalancePaise: -10.5 },
      ]),
    ).toThrow(RangeError);

    expect(() =>
      calculateSettlements([
        { memberId: 'a', netBalancePaise: 100 },
        { memberId: 'a', netBalancePaise: -100 },
      ]),
    ).toThrow();
  });
});
