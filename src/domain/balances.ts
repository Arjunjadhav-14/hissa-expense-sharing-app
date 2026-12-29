import {
  assertNonNegativePaise,
  assertPositivePaise,
  type Expense,
  type Member,
  type Paise,
  type Settlement,
} from '../models';

export interface MemberBalance {
  memberId: string;
  paidPaise: Paise;
  sharePaise: Paise;
  settledOutPaise: Paise;
  settledInPaise: Paise;
  /**
   * Net balance in integer paise:
   * `(paidPaise - sharePaise) + (settledOutPaise - settledInPaise)`.
   * - Positive (`> 0`): member is owed money (creditor).
   * - Negative (`< 0`): member owes money (debtor).
   * - Zero (`0`): member is fully settled.
   */
  netBalancePaise: Paise;
}

type ExpenseInput = Pick<Expense, 'id' | 'amountPaise' | 'payerId' | 'participants'>;
type SettlementInput = Pick<Settlement, 'id' | 'fromMemberId' | 'toMemberId' | 'amountPaise'>;

function requireMember(
  accMap: Map<string, MemberBalance>,
  memberId: string,
  context: string,
): MemberBalance {
  const entry = accMap.get(memberId);
  if (!entry) {
    throw new Error(`Unknown member ID "${memberId}" referenced in ${context}.`);
  }
  return entry;
}

/**
 * Calculates each member's total paid amount, total share, settlements sent/received,
 * and net balance using strictly integer paise.
 *
 * The payer (`payerId`) is tracked independently from the participants sharing
 * each expense (`participants`).
 */
export function calculateMemberBalances(
  members: readonly Pick<Member, 'id'>[],
  expenses: readonly ExpenseInput[],
  settlements: readonly SettlementInput[] = [],
): MemberBalance[] {
  const accMap = new Map<string, MemberBalance>();

  for (const member of members) {
    if (accMap.has(member.id)) {
      throw new Error(`Duplicate member ID: "${member.id}".`);
    }
    accMap.set(member.id, {
      memberId: member.id,
      paidPaise: 0,
      sharePaise: 0,
      settledOutPaise: 0,
      settledInPaise: 0,
      netBalancePaise: 0,
    });
  }

  for (const expense of expenses) {
    assertNonNegativePaise(expense.amountPaise, `expense "${expense.id}" amountPaise`);

    const payer = requireMember(accMap, expense.payerId, `expense "${expense.id}" payerId`);
    payer.paidPaise += expense.amountPaise;

    let allocatedTotal = 0;
    for (const participant of expense.participants) {
      assertNonNegativePaise(
        participant.sharePaise,
        `expense "${expense.id}" sharePaise for "${participant.memberId}"`,
      );
      const memberBalance = requireMember(
        accMap,
        participant.memberId,
        `expense "${expense.id}" participants`,
      );
      memberBalance.sharePaise += participant.sharePaise;
      allocatedTotal += participant.sharePaise;
    }

    if (allocatedTotal !== expense.amountPaise) {
      throw new Error(
        `Expense "${expense.id}" participant shares (${allocatedTotal}) do not equal amountPaise (${expense.amountPaise}).`,
      );
    }
  }

  for (const settlement of settlements) {
    assertPositivePaise(settlement.amountPaise, `settlement "${settlement.id}" amountPaise`);

    if (settlement.fromMemberId === settlement.toMemberId) {
      throw new Error(`Settlement "${settlement.id}" cannot have the same sender and receiver.`);
    }

    const sender = requireMember(accMap, settlement.fromMemberId, `settlement "${settlement.id}" fromMemberId`);
    const receiver = requireMember(accMap, settlement.toMemberId, `settlement "${settlement.id}" toMemberId`);

    sender.settledOutPaise += settlement.amountPaise;
    receiver.settledInPaise += settlement.amountPaise;
  }

  const results: MemberBalance[] = [];
  for (const entry of accMap.values()) {
    entry.netBalancePaise =
      entry.paidPaise - entry.sharePaise + entry.settledOutPaise - entry.settledInPaise;
    results.push(entry);
  }

  return results;
}
