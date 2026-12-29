import type { Paise } from './money';

/** A recorded settlement payment made from one member to another. */
export interface Settlement {
  id: string;
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amountPaise: Paise;
  date: string;
  note?: string;
  createdAt: string;
}

/** A calculated transfer suggestion describing who owes whom and how much. */
export interface SettlementTransfer {
  fromMemberId: string;
  toMemberId: string;
  amountPaise: Paise;
}
