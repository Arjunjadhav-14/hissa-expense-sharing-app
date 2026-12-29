// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyState, type HissaStoreState } from '../domain';
import { accountStorageKey } from '../domain/accountIsolation';
import { useHissaStore } from './useHissaStore';

const { loadAdminStateMock, syncGroupMock, deleteGroupMock } = vi.hoisted(() => ({
  loadAdminStateMock: vi.fn(),
  syncGroupMock: vi.fn(),
  deleteGroupMock: vi.fn(),
}));

vi.mock('../services/firebaseConfig', () => ({
  isFirebaseConfigured: () => true,
}));

vi.mock('../services/firestoreRepository', () => ({
  loadAdminStateFromFirestore: (...args: unknown[]) => loadAdminStateMock(...args),
  syncGroupToFirestore: (...args: unknown[]) => syncGroupMock(...args),
  deleteGroupFromFirestore: (...args: unknown[]) => deleteGroupMock(...args),
}));

function stateWithGroup(groupId: string, adminUid: string, title?: string): HissaStoreState {
  const memberId = `${groupId}-m1`;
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
    members: [{ id: memberId, groupId, name: 'Golu', createdAt: '2026-01-01T00:00:00.000Z' }],
    expenses: title
      ? [
          {
            id: `${groupId}-e1`,
            groupId,
            title,
            category: 'cat',
            amountPaise: 5_000,
            date: '2026-01-01',
            payerId: memberId,
            participantIds: [memberId],
            participants: [{ memberId, sharePaise: 5_000 }],
            createdAt: '2026-01-01T00:00:00.000Z',
          },
        ]
      : [],
  };
}

function combine(...states: HissaStoreState[]): HissaStoreState {
  return {
    ...createEmptyState(),
    activeGroupId: states[0]?.activeGroupId ?? null,
    groups: states.flatMap((s) => s.groups),
    members: states.flatMap((s) => s.members),
    categories: states.flatMap((s) => s.categories),
    expenses: states.flatMap((s) => s.expenses),
    settlements: states.flatMap((s) => s.settlements),
  };
}

describe('useHissaStore account isolation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    loadAdminStateMock.mockReset();
    syncGroupMock.mockReset();
    deleteGroupMock.mockReset();
    syncGroupMock.mockResolvedValue(undefined);
    deleteGroupMock.mockResolvedValue(undefined);
  });

  it('keeps Account A and Account B cloud/local data separate and never uploads foreign local groups', async () => {
    // Local-only groups cached in each account's own namespace.
    window.localStorage.setItem(
      accountStorageKey('uid-A'),
      JSON.stringify(stateWithGroup('g-a-local', 'uid-A', 'A local expense')),
    );
    window.localStorage.setItem(
      accountStorageKey('uid-B'),
      JSON.stringify(stateWithGroup('g-b-local', 'uid-B', 'B local expense')),
    );

    const remoteA = combine(
      stateWithGroup('g-a-cloud', 'uid-A', 'A cloud expense'),
      stateWithGroup('g-b-cloud', 'uid-B', 'B foreign expense'),
    );
    const remoteB = stateWithGroup('g-b-cloud', 'uid-B', 'B cloud expense');
    loadAdminStateMock.mockImplementation((uid: string) =>
      Promise.resolve(uid === 'uid-A' ? remoteA : remoteB),
    );

    const accountA = renderHook(() => useHissaStore('uid-A'));
    await waitFor(() => {
      expect(accountA.result.current.state.groups.map((g) => g.id).sort()).toEqual([
        'g-a-cloud',
        'g-a-local',
      ]);
    });
    expect(accountA.result.current.state.expenses.map((e) => e.title).sort()).toEqual([
      'A cloud expense',
      'A local expense',
    ]);

    await waitFor(() => {
      expect(syncGroupMock.mock.calls.map((call) => [call[0], call[1].id])).toEqual([
        ['uid-A', 'g-a-local'],
      ]);
    });

    // Simulate signing out and signing into a different Google account.
    accountA.unmount();
    const accountB = renderHook(() => useHissaStore('uid-B'));
    await waitFor(() => {
      expect(accountB.result.current.state.groups.map((g) => g.id).sort()).toEqual([
        'g-b-cloud',
        'g-b-local',
      ]);
    });
    expect(accountB.result.current.state.expenses.map((e) => e.title).sort()).toEqual([
      'B cloud expense',
      'B local expense',
    ]);

    await waitFor(() => {
      expect(syncGroupMock.mock.calls.some((call) => call[0] === 'uid-B')).toBe(true);
    });
    expect(
      syncGroupMock.mock.calls.filter((call) => call[0] === 'uid-B').map((call) => call[1].id),
    ).toEqual(['g-b-local']);
    expect(syncGroupMock.mock.calls.every((call) => call[0] === call[1].adminUid)).toBe(true);

    // Editing while signed in as B only ever writes B-owned groups.
    act(() => {
      accountB.result.current.addMember('g-b-cloud', 'New friend');
    });
    await waitFor(() => {
      expect(
        syncGroupMock.mock.calls.some(
          (call) => call[0] === 'uid-B' && call[1].id === 'g-b-cloud',
        ),
      ).toBe(true);
    });
    expect(
      syncGroupMock.mock.calls.some(
        (call) => call[0] === 'uid-B' && call[1].id.startsWith('g-a'),
      ),
    ).toBe(false);
    accountB.unmount();
  });

  it('loads anonymous/local-mode data without touching any Firebase account', () => {
    window.localStorage.setItem(
      accountStorageKey(null),
      JSON.stringify(stateWithGroup('g-anon', 'local-admin', 'Anon expense')),
    );
    loadAdminStateMock.mockResolvedValue(null);

    const local = renderHook(() => useHissaStore(null));
    expect(local.result.current.state.groups.map((g) => g.id)).toEqual(['g-anon']);
    expect(loadAdminStateMock).not.toHaveBeenCalled();
    expect(syncGroupMock).not.toHaveBeenCalled();
    local.unmount();
  });
});
