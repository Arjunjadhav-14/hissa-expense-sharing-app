import { describe, expect, it } from 'vitest';
import { createSeedState, getGroupExpenses, getGroupMembers } from './appState';
import { calculateMemberBalances } from './balances';
import { calculateSettlements } from './settlements';
import {
  addSettlementInState,
  deleteSettlementInState,
  getGroupSettlements,
} from './settlementState';

describe('settlementState', () => {
  it('records settlements that reduce balances to zero and supports undo/delete', () => {
    let state = createSeedState();
    const groupId = state.activeGroupId!;
    const members = getGroupMembers(state, groupId);
    const expenses = getGroupExpenses(state, groupId);

    const initialBalances = calculateMemberBalances(members, expenses);
    const suggested = calculateSettlements(initialBalances);
    expect(suggested.length).toBeGreaterThan(0);

    for (const transfer of suggested) {
      state = addSettlementInState(state, groupId, {
        fromMemberId: transfer.fromMemberId,
        toMemberId: transfer.toMemberId,
        amountPaise: transfer.amountPaise,
        date: '2026-12-28',
      });
    }

    const settledList = getGroupSettlements(state, groupId);
    expect(settledList).toHaveLength(suggested.length);

    const afterBalances = calculateMemberBalances(members, expenses, settledList);
    expect(afterBalances.every((b) => b.netBalancePaise === 0)).toBe(true);
    expect(calculateSettlements(afterBalances)).toEqual([]);

    // Undo first settlement
    state = deleteSettlementInState(state, settledList[0].id);
    expect(getGroupSettlements(state, groupId)).toHaveLength(suggested.length - 1);
  });

  it('rejects self-settlements, non-positive amounts, and unknown members', () => {
    const state = createSeedState();
    const groupId = state.activeGroupId!;

    expect(() =>
      addSettlementInState(state, groupId, {
        fromMemberId: 'member-golu',
        toMemberId: 'member-golu',
        amountPaise: 500,
        date: '2026-12-28',
      }),
    ).toThrow();

    expect(() =>
      addSettlementInState(state, groupId, {
        fromMemberId: 'member-golu',
        toMemberId: 'member-rahul',
        amountPaise: 0,
        date: '2026-12-28',
      }),
    ).toThrow(RangeError);

    expect(() =>
      addSettlementInState(state, groupId, {
        fromMemberId: 'unknown',
        toMemberId: 'member-rahul',
        amountPaise: 500,
        date: '2026-12-28',
      }),
    ).toThrow();
  });
});
