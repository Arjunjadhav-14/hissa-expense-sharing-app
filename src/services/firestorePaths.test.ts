import { describe, expect, it } from 'vitest';
import {
  expenseDocPath,
  expensesCollectionPath,
  groupDocPath,
  groupsCollectionPath,
  memberDocPath,
  membersCollectionPath,
  settlementDocPath,
  settlementsCollectionPath,
  userDocPath,
} from './firestorePaths';

describe('firestorePaths', () => {
  it('builds approved admin-UID-scoped Firestore paths', () => {
    expect(userDocPath('uid123')).toBe('users/uid123');
    expect(groupsCollectionPath('uid123')).toBe('users/uid123/groups');
    expect(groupDocPath('uid123', 'g1')).toBe('users/uid123/groups/g1');
    expect(membersCollectionPath('uid123', 'g1')).toBe('users/uid123/groups/g1/members');
    expect(memberDocPath('uid123', 'g1', 'm1')).toBe('users/uid123/groups/g1/members/m1');
    expect(expensesCollectionPath('uid123', 'g1')).toBe('users/uid123/groups/g1/expenses');
    expect(expenseDocPath('uid123', 'g1', 'e1')).toBe('users/uid123/groups/g1/expenses/e1');
    expect(settlementsCollectionPath('uid123', 'g1')).toBe(
      'users/uid123/groups/g1/settlements',
    );
    expect(settlementDocPath('uid123', 'g1', 's1')).toBe(
      'users/uid123/groups/g1/settlements/s1',
    );
  });

  it('rejects empty or slash-containing path segments', () => {
    expect(() => userDocPath('')).toThrow();
    expect(() => groupDocPath('uid123', 'g1/bad')).toThrow();
    expect(() => memberDocPath('uid123', 'g1', '   ')).toThrow();
  });
});
