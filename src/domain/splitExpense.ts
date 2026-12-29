import {
  assertNonNegativePaise,
  type ExpenseParticipant,
  type Paise,
} from '../models';

export type SplitMode = 'equal' | 'exact';

function compareIds(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Splits an integer-paise amount equally across the selected participant IDs.
 *
 * Remainder paise are distributed one paisa each in deterministic code-unit
 * sorted order of `memberId`, guaranteeing:
 * - No floating-point arithmetic is used.
 * - Order of input IDs does not affect allocations.
 * - Returned shares sum exactly to `amountPaise`.
 */
export function splitExpenseEqually(
  amountPaise: Paise,
  participantIds: readonly string[],
): ExpenseParticipant[] {
  assertNonNegativePaise(amountPaise, 'amountPaise');

  if (participantIds.length === 0) {
    throw new Error('At least one participant is required to split an expense.');
  }

  const seen = new Set<string>();
  for (const id of participantIds) {
    if (!id || id.trim().length === 0) {
      throw new Error('Participant member ID must be a non-empty string.');
    }
    if (seen.has(id)) {
      throw new Error(`Duplicate participant member ID: "${id}".`);
    }
    seen.add(id);
  }

  const sortedIds = [...participantIds].sort(compareIds);
  const count = sortedIds.length;
  const baseShare = Math.floor(amountPaise / count);
  const remainder = amountPaise % count;

  return sortedIds.map((memberId, index) => ({
    memberId,
    sharePaise: baseShare + (index < remainder ? 1 : 0),
  }));
}

/**
 * Builds exact-rupee custom shares for the selected participants.
 *
 * Rules:
 * - Each participant gets an explicit whole-rupee amount (paise multiple of 100).
 * - Every share must be > 0.
 * - Shares must sum exactly to amountPaise.
 * - Participant IDs must be unique and match the provided shares exactly.
 */
export function buildExactExpenseShares(
  amountPaise: Paise,
  participantIds: readonly string[],
  exactSharesPaise: Readonly<Record<string, Paise>>,
): ExpenseParticipant[] {
  assertNonNegativePaise(amountPaise, 'amountPaise');

  if (participantIds.length === 0) {
    throw new Error('At least one participant is required to split an expense.');
  }

  const seen = new Set<string>();
  for (const id of participantIds) {
    if (!id || id.trim().length === 0) {
      throw new Error('Participant member ID must be a non-empty string.');
    }
    if (seen.has(id)) {
      throw new Error(`Duplicate participant member ID: "${id}".`);
    }
    seen.add(id);
  }

  const shareKeys = Object.keys(exactSharesPaise);
  if (shareKeys.length !== participantIds.length || shareKeys.some((id) => !seen.has(id))) {
    throw new Error('Exact split amounts must be provided for each selected participant.');
  }

  const sortedIds = [...participantIds].sort(compareIds);
  let total = 0;
  const participants = sortedIds.map((memberId) => {
    const sharePaise = exactSharesPaise[memberId];
    if (!Number.isInteger(sharePaise) || sharePaise <= 0) {
      throw new Error('Each exact split amount must be a whole rupee greater than zero.');
    }
    if (sharePaise % 100 !== 0) {
      throw new Error('Exact split amounts must be in whole rupees.');
    }
    total += sharePaise;
    return { memberId, sharePaise };
  });

  if (total !== amountPaise) {
    throw new Error(
      `Exact split amounts must add up to the total expense amount. Remaining: ${(amountPaise - total) / 100}`,
    );
  }

  return participants;
}

export function isExactSplitEqual(
  amountPaise: Paise,
  participantIds: readonly string[],
  participants: readonly ExpenseParticipant[],
): boolean {
  try {
    const equal = splitExpenseEqually(amountPaise, participantIds);
    if (equal.length !== participants.length) {
      return false;
    }
    const byId = new Map(participants.map((p) => [p.memberId, p.sharePaise]));
    return equal.every((p) => byId.get(p.memberId) === p.sharePaise);
  } catch {
    return false;
  }
}
