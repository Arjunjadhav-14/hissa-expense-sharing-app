import { describe, expect, it } from 'vitest';
import { createEmptyState, type HissaStoreState } from './appState';
import {
  ANONYMOUS_STORAGE_KEY,
  accountStorageKey,
  filterStateForAdmin,
  isGroupOwnedByAdmin,
  prepareOwnedLocalState,
} from './accountIsolation';

function stateWithGroup(groupId: string, adminUid: string, title: string): HissaStoreState {
  const memberId = `${groupId}-m1`;
  const categoryId = `${groupId}-c1`;
  const expenseId = `${groupId}-e1`;
  return {
    version: 1,
    activeGroupId: groupId,
    groups: [
      {
        id: groupId,
        name: `${groupId} trip`,
        adminUid,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    members: [{ id: memberId, groupId, name: 'Golu', createdAt: '2026-01-01T00:00:00.000Z' }],
    categories: [
      {
        id: categoryId,
        groupId,
        title: 'Food',
        icon: '🍽️',
        accentColorVar: 'var(--accent-food)',
        sortOrder: 0,
      },
    ],
    expenses: [
      {
        id: expenseId,
        groupId,
        title,
        category: categoryId,
        amountPaise: 10_000,
        date: '2026-01-01',
        payerId: memberId,
        participantIds: [memberId],
        participants: [{ memberId, sharePaise: 10_000 }],
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    settlements: [],
  };
}

function combine(...states: HissaStoreState[]): HissaStoreState {
  return {
    version: 1,
    activeGroupId: states[0]?.activeGroupId ?? null,
    groups: states.flatMap((s) => s.groups),
    members: states.flatMap((s) => s.members),
    categories: states.flatMap((s) => s.categories),
    expenses: states.flatMap((s) => s.expenses),
    settlements: states.flatMap((s) => s.settlements),
  };
}

describe('account isolation', () => {
  it('gives each Firebase UID its own localStorage key, separate from anonymous mode', () => {
    expect(accountStorageKey(null)).toBe(ANONYMOUS_STORAGE_KEY);
    expect(accountStorageKey('uid-A')).toBe(`${ANONYMOUS_STORAGE_KEY}::uid-A`);
    expect(accountStorageKey('uid-B')).toBe(`${ANONYMOUS_STORAGE_KEY}::uid-B`);
    expect(accountStorageKey('uid-A')).not.toBe(accountStorageKey('uid-B'));
  });

  it('prevents Account A from seeing Account B groups and vice versa', () => {
    const combined = combine(
      stateWithGroup('g-a', 'uid-A', 'Account A expense'),
      stateWithGroup('g-b', 'uid-B', 'Account B expense'),
    );

    const forA = filterStateForAdmin(combined, 'uid-A');
    expect(forA.groups.map((g) => g.id)).toEqual(['g-a']);
    expect(forA.expenses.map((e) => e.title)).toEqual(['Account A expense']);
    expect(forA.members).toHaveLength(1);
    expect(forA.categories).toHaveLength(1);
    expect(isGroupOwnedByAdmin(forA, 'g-a', 'uid-A')).toBe(true);
    expect(isGroupOwnedByAdmin(forA, 'g-b', 'uid-A')).toBe(false);

    const forB = filterStateForAdmin(combined, 'uid-B');
    expect(forB.groups.map((g) => g.id)).toEqual(['g-b']);
    expect(forB.expenses.map((e) => e.title)).toEqual(['Account B expense']);
    expect(isGroupOwnedByAdmin(forB, 'g-a', 'uid-B')).toBe(false);
    expect(isGroupOwnedByAdmin(forB, 'g-b', 'uid-B')).toBe(true);
  });

  it('drops foreign-owned groups from local data while adopting legacy local groups of this account', () => {
    const legacy = stateWithGroup('g-legacy', 'local-admin', 'Legacy expense');
    const foreign = stateWithGroup('g-foreign', 'uid-A', 'Foreign expense');
    const owned = stateWithGroup('g-owned', 'uid-B', 'Owned expense');

    const prepared = prepareOwnedLocalState(combine(legacy, foreign, owned), 'uid-B');
    expect(prepared.groups.map((g) => [g.id, g.adminUid]).sort()).toEqual([
      ['g-legacy', 'uid-B'],
      ['g-owned', 'uid-B'],
    ]);
    expect(prepared.expenses.map((e) => e.title).sort()).toEqual(['Legacy expense', 'Owned expense']);
    expect(prepared.groups.some((g) => g.id === 'g-foreign')).toBe(false);
  });

  it('returns an empty state when no groups belong to the admin', () => {
    const foreign = stateWithGroup('g-a', 'uid-A', 'Foreign expense');
    expect(filterStateForAdmin(foreign, 'uid-B')).toEqual(createEmptyState());
    expect(prepareOwnedLocalState(foreign, 'uid-B')).toEqual(createEmptyState());
  });
});
