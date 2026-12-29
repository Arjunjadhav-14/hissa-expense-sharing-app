import { describe, expect, it } from 'vitest';
import { createEmptyState, type HissaStoreState } from './appState';
import { mergeBackupIntoState, parseBackupState, replaceBackupState } from './backup';

function makeState(groupId: string, adminUid: string): HissaStoreState {
  return {
    version: 1,
    activeGroupId: groupId,
    groups: [
      {
        id: groupId,
        name: `Trip ${groupId}`,
        adminUid,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    members: [{ id: `${groupId}-m1`, groupId, name: 'A', createdAt: '2026-01-01T00:00:00.000Z' }],
    categories: [
      {
        id: `${groupId}-c1`,
        groupId,
        title: 'Food',
        icon: '🍽️',
        accentColorVar: 'var(--accent-food)',
        sortOrder: 0,
      },
    ],
    expenses: [
      {
        id: `${groupId}-e1`,
        groupId,
        title: 'Lunch',
        category: `${groupId}-c1`,
        amountPaise: 10000,
        date: '2026-01-01',
        payerId: `${groupId}-m1`,
        participantIds: [`${groupId}-m1`],
        participants: [{ memberId: `${groupId}-m1`, sharePaise: 10000 }],
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    settlements: [],
  };
}

describe('backup import', () => {
  it('parses and stamps imported groups to the current admin', () => {
    const parsed = parseBackupState(makeState('g1', 'old-admin'), 'uid-A');
    expect(parsed.groups[0].adminUid).toBe('uid-A');
    expect(parsed.groups[0].id).toBe('g1');
  });

  it('merge skips existing group IDs and adds new groups only', () => {
    const current = makeState('g1', 'uid-A');
    const imported: HissaStoreState = {
      ...makeState('g1', 'other'),
      groups: [...makeState('g1', 'other').groups, ...makeState('g2', 'other').groups],
      members: [...makeState('g1', 'other').members, ...makeState('g2', 'other').members],
      categories: [...makeState('g1', 'other').categories, ...makeState('g2', 'other').categories],
      expenses: [...makeState('g1', 'other').expenses, ...makeState('g2', 'other').expenses],
      settlements: [],
    };

    const result = mergeBackupIntoState(current, imported, 'uid-A');
    expect(result.skippedGroupIds).toEqual(['g1']);
    expect(result.importedGroupIds).toEqual(['g2']);
    expect(result.state.groups.map((g) => g.id)).toEqual(['g1', 'g2']);
    expect(result.state.groups.find((g) => g.id === 'g2')?.adminUid).toBe('uid-A');
    expect(result.state.expenses).toHaveLength(2);
  });

  it('replace returns imported state stamped to current admin', () => {
    const imported = makeState('g2', 'foreign');
    const result = replaceBackupState(imported, 'uid-A');
    expect(result.importedGroupIds).toEqual(['g2']);
    expect(result.skippedGroupIds).toEqual([]);
    expect(result.state.groups[0].adminUid).toBe('uid-A');
  });

  it('rejects invalid backup payloads', () => {
    expect(() => parseBackupState({} as unknown, 'uid-A')).toThrow(/unsupported version/i);
    expect(() => parseBackupState({ version: 1, groups: [], members: [], categories: [], expenses: [] } as unknown, 'uid-A')).toThrow();
    expect(() => parseBackupState(null, 'uid-A')).toThrow();
  });

  it('empty replace becomes an empty state', () => {
    const empty = createEmptyState();
    const result = replaceBackupState(empty, 'uid-A');
    expect(result.state).toEqual(createEmptyState());
  });
});
