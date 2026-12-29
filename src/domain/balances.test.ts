import { describe, expect, it } from 'vitest';
import { calculateMemberBalances } from './balances';
import { splitExpenseEqually } from './splitExpense';

const members = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('calculateMemberBalances', () => {
  it('calculates balances for a single shared expense including payer', () => {
    const expenses = [
      {
        id: 'e1',
        amountPaise: 250_000,
        payerId: 'a',
        participants: splitExpenseEqually(250_000, ['a', 'b', 'c']),
      },
    ];

    const balances = calculateMemberBalances(members, expenses);

    expect(balances).toEqual([
      {
        memberId: 'a',
        paidPaise: 250_000,
        sharePaise: 83_334,
        settledOutPaise: 0,
        settledInPaise: 0,
        netBalancePaise: 166_666,
      },
      {
        memberId: 'b',
        paidPaise: 0,
        sharePaise: 83_333,
        settledOutPaise: 0,
        settledInPaise: 0,
        netBalancePaise: -83_333,
      },
      {
        memberId: 'c',
        paidPaise: 0,
        sharePaise: 83_333,
        settledOutPaise: 0,
        settledInPaise: 0,
        netBalancePaise: -83_333,
      },
    ]);

    const netSum = balances.reduce((sum, b) => sum + b.netBalancePaise, 0);
    expect(netSum).toBe(0);
  });

  it('keeps payer separate when payer is NOT a participant sharing the expense', () => {
    const expenses = [
      {
        id: 'e1',
        amountPaise: 100_000,
        payerId: 'a',
        participants: splitExpenseEqually(100_000, ['b', 'c']),
      },
    ];

    const balances = calculateMemberBalances(members, expenses);

    expect(balances).toEqual([
      {
        memberId: 'a',
        paidPaise: 100_000,
        sharePaise: 0,
        settledOutPaise: 0,
        settledInPaise: 0,
        netBalancePaise: 100_000,
      },
      {
        memberId: 'b',
        paidPaise: 0,
        sharePaise: 50_000,
        settledOutPaise: 0,
        settledInPaise: 0,
        netBalancePaise: -50_000,
      },
      {
        memberId: 'c',
        paidPaise: 0,
        sharePaise: 50_000,
        settledOutPaise: 0,
        settledInPaise: 0,
        netBalancePaise: -50_000,
      },
    ]);
  });

  it('combines multiple expenses and applies recorded settlements accurately', () => {
    const expenses = [
      {
        id: 'hotel',
        amountPaise: 256_000,
        payerId: 'a',
        participants: splitExpenseEqually(256_000, ['a', 'b', 'c']),
      },
      {
        id: 'breakfast',
        amountPaise: 36_200,
        payerId: 'b',
        participants: splitExpenseEqually(36_200, ['a', 'b', 'c']),
      },
      {
        id: 'travel',
        amountPaise: 62_000,
        payerId: 'c',
        participants: splitExpenseEqually(62_000, ['a', 'b']),
      },
    ];

    const settlements = [
      {
        id: 's1',
        fromMemberId: 'b',
        toMemberId: 'a',
        amountPaise: 50_000,
      },
    ];

    const balances = calculateMemberBalances(members, expenses, settlements);
    const totalPaid = balances.reduce((sum, b) => sum + b.paidPaise, 0);
    const totalShare = balances.reduce((sum, b) => sum + b.sharePaise, 0);
    const netSum = balances.reduce((sum, b) => sum + b.netBalancePaise, 0);

    expect(totalPaid).toBe(354_200);
    expect(totalShare).toBe(354_200);
    expect(netSum).toBe(0);

    const bBalance = balances.find((b) => b.memberId === 'b')!;
    expect(bBalance.settledOutPaise).toBe(50_000);
    expect(bBalance.settledInPaise).toBe(0);

    const aBalance = balances.find((b) => b.memberId === 'a')!;
    expect(aBalance.settledInPaise).toBe(50_000);
    expect(aBalance.settledOutPaise).toBe(0);
  });

  it('returns zero balances when there are no expenses', () => {
    const balances = calculateMemberBalances(members, []);
    expect(balances.every((b) => b.netBalancePaise === 0)).toBe(true);
  });

  it('rejects duplicate members', () => {
    expect(() => calculateMemberBalances([{ id: 'a' }, { id: 'a' }], [])).toThrow();
  });

  it('rejects expenses whose participant shares do not sum to amountPaise', () => {
    expect(() =>
      calculateMemberBalances(members, [
        {
          id: 'bad',
          amountPaise: 1000,
          payerId: 'a',
          participants: [
            { memberId: 'a', sharePaise: 500 },
            { memberId: 'b', sharePaise: 499 },
          ],
        },
      ]),
    ).toThrow();
  });

  it('rejects unknown payer or participant member IDs', () => {
    expect(() =>
      calculateMemberBalances(members, [
        {
          id: 'e1',
          amountPaise: 100,
          payerId: 'unknown',
          participants: [{ memberId: 'a', sharePaise: 100 }],
        },
      ]),
    ).toThrow();

    expect(() =>
      calculateMemberBalances(members, [
        {
          id: 'e2',
          amountPaise: 100,
          payerId: 'a',
          participants: [{ memberId: 'unknown', sharePaise: 100 }],
        },
      ]),
    ).toThrow();
  });

  it('rejects self-settlements and non-positive settlements', () => {
    expect(() =>
      calculateMemberBalances(members, [], [
        { id: 's1', fromMemberId: 'a', toMemberId: 'a', amountPaise: 100 },
      ]),
    ).toThrow();

    expect(() =>
      calculateMemberBalances(members, [], [
        { id: 's2', fromMemberId: 'a', toMemberId: 'b', amountPaise: 0 },
      ]),
    ).toThrow(RangeError);

    expect(() =>
      calculateMemberBalances(members, [], [
        { id: 's3', fromMemberId: 'a', toMemberId: 'b', amountPaise: -50 },
      ]),
    ).toThrow(RangeError);
  });
});
