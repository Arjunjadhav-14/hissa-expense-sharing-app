import { assertPositivePaise, type Paise, type Settlement } from '../models';
import { createId, type HissaStoreState } from './appState';

export interface SettlementInput {
  fromMemberId: string;
  toMemberId: string;
  amountPaise: Paise;
  date: string;
  note?: string;
}

export function getGroupSettlements(state: HissaStoreState, groupId: string): Settlement[] {
  return state.settlements.filter((s) => s.groupId === groupId);
}

export function addSettlementInState(
  state: HissaStoreState,
  groupId: string,
  input: SettlementInput,
): HissaStoreState {
  assertPositivePaise(input.amountPaise, 'settlement amountPaise');

  if (!state.groups.some((g) => g.id === groupId)) {
    throw new Error(`Unknown group ID: "${groupId}".`);
  }
  if (input.fromMemberId === input.toMemberId) {
    throw new Error('Sender and receiver must be different members.');
  }

  const groupMemberIds = new Set(
    state.members.filter((m) => m.groupId === groupId).map((m) => m.id),
  );
  if (!groupMemberIds.has(input.fromMemberId)) {
    throw new Error('Sender does not belong to this group.');
  }
  if (!groupMemberIds.has(input.toMemberId)) {
    throw new Error('Receiver does not belong to this group.');
  }

  const newSettlement: Settlement = {
    id: createId('settle'),
    groupId,
    fromMemberId: input.fromMemberId,
    toMemberId: input.toMemberId,
    amountPaise: input.amountPaise,
    date: input.date || new Date().toISOString().slice(0, 10),
    note: input.note?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };

  return {
    ...state,
    settlements: [...state.settlements, newSettlement],
  };
}

export function deleteSettlementInState(
  state: HissaStoreState,
  settlementId: string,
): HissaStoreState {
  return {
    ...state,
    settlements: state.settlements.filter((s) => s.id !== settlementId),
  };
}
