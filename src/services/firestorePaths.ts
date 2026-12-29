function assertSegment(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('/')) {
    throw new Error(`Invalid Firestore path segment for ${label}: "${value}".`);
  }
  return trimmed;
}

export function userDocPath(adminUid: string): string {
  return `users/${assertSegment(adminUid, 'adminUid')}`;
}

export function groupsCollectionPath(adminUid: string): string {
  return `${userDocPath(adminUid)}/groups`;
}

export function groupDocPath(adminUid: string, groupId: string): string {
  return `${groupsCollectionPath(adminUid)}/${assertSegment(groupId, 'groupId')}`;
}

export function membersCollectionPath(adminUid: string, groupId: string): string {
  return `${groupDocPath(adminUid, groupId)}/members`;
}

export function memberDocPath(adminUid: string, groupId: string, memberId: string): string {
  return `${membersCollectionPath(adminUid, groupId)}/${assertSegment(memberId, 'memberId')}`;
}

export function expensesCollectionPath(adminUid: string, groupId: string): string {
  return `${groupDocPath(adminUid, groupId)}/expenses`;
}

export function expenseDocPath(adminUid: string, groupId: string, expenseId: string): string {
  return `${expensesCollectionPath(adminUid, groupId)}/${assertSegment(expenseId, 'expenseId')}`;
}

export function settlementsCollectionPath(adminUid: string, groupId: string): string {
  return `${groupDocPath(adminUid, groupId)}/settlements`;
}

export function settlementDocPath(
  adminUid: string,
  groupId: string,
  settlementId: string,
): string {
  return `${settlementsCollectionPath(adminUid, groupId)}/${assertSegment(settlementId, 'settlementId')}`;
}
