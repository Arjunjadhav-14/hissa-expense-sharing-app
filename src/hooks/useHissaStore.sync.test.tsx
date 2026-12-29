// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyState } from '../domain';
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

vi.mock('../services/firestoreRepository', async () => {
  const { withTimeout } = await import('../services/cloudTimeout');
  return {
    loadAdminStateFromFirestore: (uid: string) =>
      withTimeout(loadAdminStateMock(uid), 'Loading cloud data', 20_000),
    syncGroupToFirestore: (...args: unknown[]) =>
      withTimeout(syncGroupMock(...args), 'Syncing group', 15_000),
    deleteGroupFromFirestore: (...args: unknown[]) =>
      withTimeout(deleteGroupMock(...args), 'Deleting group', 15_000),
  };
});

function stateWithGroup(groupId: string, adminUid: string) {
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

function seedLocalGroup(uid: string, groupId: string) {
  window.localStorage.setItem(
    accountStorageKey(uid),
    JSON.stringify(stateWithGroup(groupId, uid)),
  );
}

async function flushPromises() {
  await act(async () => {
    for (let i = 0; i < 10; i += 1) {
      await Promise.resolve();
    }
  });
}

async function advanceTimers(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
    for (let i = 0; i < 10; i += 1) {
      await Promise.resolve();
    }
  });
}

describe('useHissaStore sync lifecycle', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    loadAdminStateMock.mockReset();
    syncGroupMock.mockReset();
    deleteGroupMock.mockReset();
    syncGroupMock.mockResolvedValue(undefined);
    deleteGroupMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not stay stuck on Syncing when hydration never settles', async () => {
    loadAdminStateMock.mockReturnValue(new Promise(() => {}));

    const hook = renderHook(() => useHissaStore('uid-A'));
    await flushPromises();
    expect(hook.result.current.syncStatus).toBe('syncing');

    await advanceTimers(20_000);
    expect(hook.result.current.syncStatus).toBe('error');
    expect(hook.result.current.syncError).toMatch(/timed out/i);
    hook.unmount();
  });

  it('does not stay stuck on Syncing when a group push hangs, prevents duplicate pushes, and allows retry', async () => {
    seedLocalGroup('uid-A', 'g-a-local');
    loadAdminStateMock.mockResolvedValue(stateWithGroup('g-a-cloud', 'uid-A'));
    syncGroupMock.mockReturnValue(new Promise(() => {}));

    const hook = renderHook(() => useHissaStore('uid-A'));
    await flushPromises();
    expect(hook.result.current.syncStatus).toBe('synced');

    await advanceTimers(500);
    expect(syncGroupMock).toHaveBeenCalledTimes(1);
    expect(hook.result.current.syncStatus).toBe('syncing');

    await advanceTimers(15_000);
    expect(hook.result.current.syncStatus).toBe('error');
    expect(hook.result.current.syncError).toMatch(/timed out/i);

    // Duplicate retry attempts must not launch simultaneous pushes.
    syncGroupMock.mockReturnValue(new Promise(() => {}));
    await act(async () => {
      hook.result.current.retrySync();
      hook.result.current.retrySync();
    });
    expect(syncGroupMock).toHaveBeenCalledTimes(2);

    syncGroupMock.mockResolvedValue(undefined);
    await advanceTimers(15_000);
    expect(hook.result.current.syncStatus).toBe('synced');
    expect(hook.result.current.syncError).toBeNull();
    hook.unmount();
  });

  it('isolates an in-flight Account A push from Account B after switching accounts', async () => {
    seedLocalGroup('uid-A', 'g-local-A');
    seedLocalGroup('uid-B', 'g-local-B');
    loadAdminStateMock.mockImplementation((uid: string) =>
      Promise.resolve(stateWithGroup(`g-${uid}`, uid)),
    );
    let resolveStalePush!: () => void;
    syncGroupMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveStalePush = resolve;
        }),
    );

    const hook = renderHook(({ uid }) => useHissaStore(uid), {
      initialProps: { uid: 'uid-A' },
    });
    await flushPromises();
    await advanceTimers(500);
    expect(syncGroupMock.mock.calls[0][0]).toBe('uid-A');

    await act(async () => {
      hook.rerender({ uid: 'uid-B' });
    });
    await flushPromises();
    expect(hook.result.current.state.groups.map((g) => g.id)).toEqual(['g-uid-B']);

    await act(async () => {
      resolveStalePush();
    });
    await flushPromises();
    // Stale Account A completion must not alter Account B's status or queues.
    expect(hook.result.current.syncStatus).toBe('synced');
    expect(hook.result.current.state.groups.map((g) => g.id)).toEqual(['g-uid-B']);
    hook.unmount();
  });
});
