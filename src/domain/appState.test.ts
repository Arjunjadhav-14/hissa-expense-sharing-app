import { describe, expect, it } from 'vitest';
import {
  addMemberInState,
  canRemoveMember,
  createEmptyState,
  createGroupInState,
  createSeedState,
  deleteGroupInState,
  getCategoryTotalPaise,
  getGroupCategories,
  getGroupMembers,
  getGroupTotalPaise,
  removeMemberInState,
  renameGroupInState,
  renameMemberInState,
} from './appState';

describe('appState', () => {
  it('seeds Mumbai trip matching reference screenshot totals and categories', () => {
    const state = createSeedState();
    const groupId = state.activeGroupId!;

    expect(state.groups).toHaveLength(1);
    expect(state.groups[0].name).toBe('Mumbai trip');
    expect(state.groups[0].adminUid).toBe('local-admin');
    expect(getGroupMembers(state, groupId)).toHaveLength(3);
    expect(getGroupCategories(state, groupId)).toHaveLength(5);
    expect(getGroupTotalPaise(state, groupId)).toBe(742_200);
    expect(getCategoryTotalPaise(state, groupId, 'cat-hotel')).toBe(256_000);
    expect(getCategoryTotalPaise(state, groupId, 'cat-breakfast')).toBe(36_200);
    expect(getCategoryTotalPaise(state, groupId, 'cat-movie')).toBe(290_000);
    expect(getCategoryTotalPaise(state, groupId, 'cat-travel')).toBe(62_000);
    expect(getCategoryTotalPaise(state, groupId, 'cat-restaurant')).toBe(98_000);
  });

  it('creates, renames, and deletes a group cleanly', () => {
    let state = createEmptyState();
    state = createGroupInState(state, 'Goa weekend', ['Aarav', 'Neha'], 'admin-123');

    expect(state.groups).toHaveLength(1);
    const goaId = state.groups[0].id;
    expect(state.groups[0].adminUid).toBe('admin-123');
    expect(state.activeGroupId).toBe(goaId);
    expect(getGroupMembers(state, goaId).map((m) => m.name)).toEqual(['Aarav', 'Neha']);
    expect(getGroupCategories(state, goaId)).toHaveLength(5);

    state = renameGroupInState(state, goaId, 'Goa trip 2026');
    expect(state.groups[0].name).toBe('Goa trip 2026');

    state = deleteGroupInState(state, goaId);
    expect(state.groups).toHaveLength(0);
    expect(state.activeGroupId).toBeNull();
    expect(state.members).toHaveLength(0);
    expect(state.categories).toHaveLength(0);
  });

  it('adds, renames, and removes unreferenced members', () => {
    let state = createSeedState();
    const groupId = state.activeGroupId!;

    state = addMemberInState(state, groupId, 'Amit');
    const amit = getGroupMembers(state, groupId).find((m) => m.name === 'Amit')!;
    expect(amit).toBeDefined();

    state = renameMemberInState(state, amit.id, 'Amit Sharma');
    expect(getGroupMembers(state, groupId).find((m) => m.id === amit.id)?.name).toBe(
      'Amit Sharma',
    );

    expect(canRemoveMember(state, amit.id).allowed).toBe(true);
    state = removeMemberInState(state, amit.id);
    expect(getGroupMembers(state, groupId).find((m) => m.id === amit.id)).toBeUndefined();
  });

  it('blocks removing a member who is referenced by existing expenses', () => {
    const state = createSeedState();
    const check = canRemoveMember(state, 'member-golu');

    expect(check.allowed).toBe(false);
    expect(check.reason).toContain('existing expenses');
    expect(() => removeMemberInState(state, 'member-golu')).toThrow();
  });

  it('blocks removing the last remaining member in a group', () => {
    let state = createEmptyState();
    state = createGroupInState(state, 'Solo trip', ['Golu']);
    const memberId = state.members[0].id;

    expect(canRemoveMember(state, memberId).allowed).toBe(false);
    expect(() => removeMemberInState(state, memberId)).toThrow();
  });

  it('rejects blank group or member names', () => {
    const state = createSeedState();
    expect(() => createGroupInState(state, '   ')).toThrow();
    expect(() => renameGroupInState(state, state.activeGroupId!, '')).toThrow();
    expect(() => addMemberInState(state, state.activeGroupId!, '  ')).toThrow();
  });
});
