import { describe, expect, it } from 'vitest';
import { createEmptyState, type HissaStoreState } from './appState';
import { mergeHydratedStates } from './hydrationMerge';

function buildState(options: {
  groupId: string;
  name: string;
  adminUid?: string;
  expenseTitle?: string;
}): HissaStoreState {
  const { groupId, name, adminUid = 'local-admin', expenseTitle } = options;
  return {
    version: 1,
    activeGroupId: groupId,
    groups: [
      {
        id: groupId,
        name,
        adminUid,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    members: [{ id: `${groupId}-m1`, groupId, name: 'Golu', createdAt: '2026-01-01T00:00:00.000Z' }],
    categories: [],
    expenses: expenseTitle
      ? [
          {
            id: `${groupId}-e1`,
            groupId,
            title: expenseTitle,
            category: 'cat-hotel',
            amountPaise: 10_000,
            date: '2026-01-01',
            payerId: `${groupId}-m1`,
            participantIds: [`${groupId}-m1`],
            participants: [{ memberId: `${groupId}-m1`, sharePaise: 10_000 }],
            createdAt: '2026-01-01T00:00:00.000Z',
          },
        ]
      : [],
    settlements: [],
  };
}

const emptyInput = {
  changedGroupIds: [] as string[],
  deletedGroupIds: [] as string[],
  localWiped: false,
  adminUid: null as string | null,
};

describe('mergeHydratedStates', () => {
  it('keeps local groups and stamps adminUid when cloud has no groups', () => {
    const local = buildState({ groupId: 'g1', name: 'Local trip' });
    const result = mergeHydratedStates({
      ...emptyInput,
      remoteState: null,
      localState: local,
      adminUid: 'admin-uid-1',
    });

    expect(result.state.groups).toHaveLength(1);
    expect(result.state.groups[0].adminUid).toBe('admin-uid-1');
    expect(result.dirtyGroupIds).toEqual(['g1']);
    expect(result.deletedRemoteGroupIds).toEqual([]);
  });

  it('adopts remote state untouched when there are no local edits', () => {
    const local = createEmptyState();
    const remote = buildState({
      groupId: 'g1',
      name: 'Cloud trip',
      adminUid: 'admin-uid-1',
      expenseTitle: 'Cloud expense',
    });

    const result = mergeHydratedStates({
      ...emptyInput,
      remoteState: remote,
      localState: local,
      adminUid: 'admin-uid-1',
    });

    expect(result.state).toEqual(remote);
    expect(result.dirtyGroupIds).toEqual([]);
    expect(result.deletedRemoteGroupIds).toEqual([]);
  });

  it('preserves locally edited groups, remote-only groups, and local-only groups', () => {
    const local = {
      ...buildState({ groupId: 'g1', name: 'Local edit', expenseTitle: 'Local expense' }),
      groups: [
        ...buildState({ groupId: 'g1', name: 'Local edit' }).groups,
        ...buildState({ groupId: 'g-local', name: 'Only local' }).groups,
      ],
      members: [
        ...buildState({ groupId: 'g1', name: 'Local edit' }).members,
        ...buildState({ groupId: 'g-local', name: 'Only local' }).members,
      ],
      expenses: buildState({ groupId: 'g1', name: 'Local edit', expenseTitle: 'Local expense' })
        .expenses,
    };
    const remote = {
      ...buildState({ groupId: 'g1', name: 'Cloud version', expenseTitle: 'Cloud expense' }),
      groups: [
        ...buildState({ groupId: 'g1', name: 'Cloud version', adminUid: 'admin-uid-1' }).groups,
        ...buildState({ groupId: 'g-cloud', name: 'Only cloud', adminUid: 'admin-uid-1' }).groups,
      ],
      members: [
        ...buildState({ groupId: 'g1', name: 'Cloud version' }).members,
        ...buildState({ groupId: 'g-cloud', name: 'Only cloud' }).members,
      ],
      expenses: [
        ...buildState({ groupId: 'g1', name: 'Cloud version', expenseTitle: 'Cloud expense' })
          .expenses,
        ...buildState({
          groupId: 'g-cloud',
          name: 'Only cloud',
          expenseTitle: 'Cloud-only expense',
        }).expenses,
      ],
    };

    const result = mergeHydratedStates({
      ...emptyInput,
      remoteState: remote,
      localState: local,
      changedGroupIds: ['g1'],
      adminUid: 'admin-uid-1',
    });

    expect(result.state.groups.map((g) => g.id).sort()).toEqual(['g-cloud', 'g-local', 'g1']);
    expect(result.state.groups.find((g) => g.id === 'g1')?.name).toBe('Local edit');
    expect(result.state.groups.find((g) => g.id === 'g-cloud')?.adminUid).toBe('admin-uid-1');
    expect(result.state.expenses.map((e) => e.title).sort()).toEqual([
      'Cloud-only expense',
      'Local expense',
    ]);
    expect(result.state.members).toHaveLength(3);
    expect(result.dirtyGroupIds.sort()).toEqual(['g-local', 'g1']);
    expect(result.deletedRemoteGroupIds).toEqual([]);
  });

  it('excludes locally deleted groups from both local and cloud and queues remote deletion', () => {
    const local = createEmptyState();
    const remote = {
      ...buildState({ groupId: 'g1', name: 'Keep', adminUid: 'admin-uid-1' }),
      groups: [
        ...buildState({ groupId: 'g1', name: 'Keep', adminUid: 'admin-uid-1' }).groups,
        ...buildState({ groupId: 'g2', name: 'Removed locally', adminUid: 'admin-uid-1' }).groups,
      ],
      members: [
        ...buildState({ groupId: 'g1', name: 'Keep' }).members,
        ...buildState({ groupId: 'g2', name: 'Removed locally' }).members,
      ],
    };

    const result = mergeHydratedStates({
      ...emptyInput,
      remoteState: remote,
      localState: local,
      deletedGroupIds: ['g2'],
      adminUid: 'admin-uid-1',
    });

    expect(result.state.groups.map((g) => g.id)).toEqual(['g1']);
    expect(result.state.members).toHaveLength(1);
    expect(result.state.activeGroupId).toBe('g1');
    expect(result.deletedRemoteGroupIds).toEqual(['g2']);
    expect(result.dirtyGroupIds).toEqual([]);
  });

  it('wipes local and cloud trees when Delete All Data happened during hydration', () => {
    const local = createEmptyState();
    const remote = buildState({ groupId: 'g1', name: 'Cloud', adminUid: 'admin-uid-1' });

    const result = mergeHydratedStates({
      ...emptyInput,
      remoteState: remote,
      localState: local,
      localWiped: true,
      adminUid: 'admin-uid-1',
    });

    expect(result.state).toEqual(createEmptyState());
    expect(result.dirtyGroupIds).toEqual([]);
    expect(result.deletedRemoteGroupIds).toEqual(['g1']);
  });

  it('falls back activeGroupId to a valid group when the preferred one was removed', () => {
    const local = {
      ...buildState({ groupId: 'g-deleted', name: 'Deleted' }),
      activeGroupId: 'g-deleted',
    };
    const remote = buildState({ groupId: 'g-cloud', name: 'Cloud', adminUid: 'admin-uid-1' });

    const result = mergeHydratedStates({
      ...emptyInput,
      remoteState: remote,
      localState: local,
      deletedGroupIds: ['g-deleted'],
      adminUid: 'admin-uid-1',
    });

    expect(result.state.activeGroupId).toBe('g-cloud');
  });

  it('never shows or uploads another account’s local-only groups', () => {
    const local = {
      ...buildState({ groupId: 'g-a-local', name: 'Account A local', adminUid: 'uid-A' }),
      groups: [
        ...buildState({ groupId: 'g-a-local', name: 'Account A local', adminUid: 'uid-A' }).groups,
        ...buildState({ groupId: 'g-b-local', name: 'Account B local', adminUid: 'uid-B' }).groups,
      ],
      members: [
        ...buildState({ groupId: 'g-a-local', name: 'Account A local', adminUid: 'uid-A' }).members,
        ...buildState({ groupId: 'g-b-local', name: 'Account B local', adminUid: 'uid-B' }).members,
      ],
    };
    const remote = buildState({ groupId: 'g-a-cloud', name: 'Account A cloud', adminUid: 'uid-A' });

    const forA = mergeHydratedStates({
      ...emptyInput,
      remoteState: remote,
      localState: local,
      adminUid: 'uid-A',
    });
    expect(forA.state.groups.map((g) => g.id)).toEqual(['g-a-cloud', 'g-a-local']);
    expect(forA.dirtyGroupIds).toEqual(['g-a-local']);

    const forB = mergeHydratedStates({
      ...emptyInput,
      remoteState: null,
      localState: local,
      adminUid: 'uid-B',
    });
    expect(forB.state.groups.map((g) => g.id)).toEqual(['g-b-local']);
    expect(forB.dirtyGroupIds).toEqual(['g-b-local']);
    expect(forB.state.groups[0].adminUid).toBe('uid-B');
  });

  it('excludes remote groups stamped for a different adminUid', () => {
    const remote = {
      ...buildState({ groupId: 'g-a', name: 'Account A', adminUid: 'uid-A' }),
      groups: [
        ...buildState({ groupId: 'g-a', name: 'Account A', adminUid: 'uid-A' }).groups,
        ...buildState({ groupId: 'g-b', name: 'Account B', adminUid: 'uid-B' }).groups,
      ],
      members: [
        ...buildState({ groupId: 'g-a', name: 'Account A', adminUid: 'uid-A' }).members,
        ...buildState({ groupId: 'g-b', name: 'Account B', adminUid: 'uid-B' }).members,
      ],
    };

    const forA = mergeHydratedStates({
      ...emptyInput,
      remoteState: remote,
      localState: createEmptyState(),
      adminUid: 'uid-A',
    });
    expect(forA.state.groups.map((g) => g.id)).toEqual(['g-a']);
    expect(forA.state.members).toHaveLength(1);
    expect(forA.dirtyGroupIds).toEqual([]);
  });
});
