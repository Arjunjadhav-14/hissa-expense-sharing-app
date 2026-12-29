import type { Paise } from './money';

export interface ExpenseParticipant {
  memberId: string;
  sharePaise: Paise;
}

export type ExpenseShare = ExpenseParticipant;

export interface Expense {
  id: string;
  groupId: string;
  title: string;
  category: string;
  amountPaise: Paise;
  /** ISO-8601 date string (e.g. "2026-12-27"). */
  date: string;
  /** Member who paid the full expense; kept separate from participants sharing it. */
  payerId: string;
  /** Selected participant member IDs sharing the expense. */
  participantIds: string[];
  /** Deterministically allocated integer-paise shares summing exactly to amountPaise. */
  participants: ExpenseParticipant[];
  createdAt: string;
}
