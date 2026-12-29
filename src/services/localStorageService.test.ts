// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyState, type HissaStoreState } from '../domain';
import { ANONYMOUS_STORAGE_KEY, accountStorageKey } from '../domain/accountIsolation';
import { loadStoreState, saveStoreState } from './localStorageService';

function stateWithGroup(groupId: string, adminUid: string): HissaStoreState {
  return {
    ...createEmptyState(),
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
    members: [{ id: `${groupId}-m1`, groupId, name: 'Golu', createdAt: '2026-01-01T00:00:00.000Z' }],
  };
}

describe('account-scoped localStorage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('stores each admin UID in a separate key and never inherits another account’s local groups', () => {
    saveStoreState(stateWithGroup('g-a', 'uid-A'), 'uid-A');
    saveStoreState(stateWithGroup('g-b', 'uid-B'), 'uid-B');

    expect(window.localStorage.getItem(accountStorageKey('uid-A'))).toBeTruthy();
    expect(window.localStorage.getItem(accountStorageKey('uid-B'))).toBeTruthy();
    expect(window.localStorage.getItem(ANONYMOUS_STORAGE_KEY)).toBeNull();

    expect(loadStoreState('uid-A').groups.map((g) => g.id)).toEqual(['g-a']);
    expect(loadStoreState('uid-B').groups.map((g) => g.id)).toEqual(['g-b']);
  });

  it('does not read anonymous/local-mode data for a signed-in admin', () => {
    saveStoreState(stateWithGroup('g-anon', 'local-admin'), null);

    expect(loadStoreState(null).groups.map((g) => g.id)).toEqual(['g-anon']);
    expect(loadStoreState('uid-A')).toEqual(createEmptyState());
  });

  it('refuses to persist foreign-owned groups under a different account key', () => {
    saveStoreState(stateWithGroup('g-a', 'uid-A'), 'uid-B');

    expect(loadStoreState('uid-B')).toEqual(createEmptyState());
    expect(loadStoreState('uid-A')).toEqual(createEmptyState());
  });
});
