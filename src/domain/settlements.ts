import { assertSafeIntegerPaise, type SettlementTransfer } from '../models';
import type { MemberBalance } from './balances';

interface BalanceNode {
  memberId: string;
  amountPaise: number;
}

function compareIds(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function sortDescendingByAmount(a: BalanceNode, b: BalanceNode): number {
  if (b.amountPaise !== a.amountPaise) {
    return b.amountPaise - a.amountPaise;
  }
  return compareIds(a.memberId, b.memberId);
}

/**
 * Calculates deterministic settlement transfers indicating who owes whom
 * based on each member's integer-paise net balance.
 *
 * Uses greedy matching from largest debtor to largest creditor with code-unit
 * ID tie-breaking so output is deterministic and minimizes transfer count.
 */
export function calculateSettlements(
  balances: readonly Pick<MemberBalance, 'memberId' | 'netBalancePaise'>[],
): SettlementTransfer[] {
  let totalNet = 0;
  const debtors: BalanceNode[] = [];
  const creditors: BalanceNode[] = [];
  const seen = new Set<string>();

  for (const balance of balances) {
    assertSafeIntegerPaise(
      balance.netBalancePaise,
      `netBalancePaise for "${balance.memberId}"`,
    );

    if (seen.has(balance.memberId)) {
      throw new Error(`Duplicate member ID in balances: "${balance.memberId}".`);
    }
    seen.add(balance.memberId);

    totalNet += balance.netBalancePaise;

    if (balance.netBalancePaise < 0) {
      debtors.push({ memberId: balance.memberId, amountPaise: -balance.netBalancePaise });
    } else if (balance.netBalancePaise > 0) {
      creditors.push({ memberId: balance.memberId, amountPaise: balance.netBalancePaise });
    }
  }

  if (totalNet !== 0) {
    throw new Error(`Balances do not sum to zero. Remaining discrepancy: ${totalNet} paise.`);
  }

  debtors.sort(sortDescendingByAmount);
  creditors.sort(sortDescendingByAmount);

  const transfers: SettlementTransfer[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const transferAmount = Math.min(debtor.amountPaise, creditor.amountPaise);

    if (transferAmount > 0) {
      transfers.push({
        fromMemberId: debtor.memberId,
        toMemberId: creditor.memberId,
        amountPaise: transferAmount,
      });
    }

    debtor.amountPaise -= transferAmount;
    creditor.amountPaise -= transferAmount;

    if (debtor.amountPaise === 0) debtorIndex += 1;
    if (creditor.amountPaise === 0) creditorIndex += 1;
  }

  return transfers;
}
