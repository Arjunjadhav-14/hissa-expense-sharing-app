import type { Expense, Group, Member, Paise, Settlement } from '../models';
import { splitExpenseEqually } from './splitExpense';

export interface ExpenseCategory {
  id: string;
  groupId: string;
  title: string;
  icon: string;
  accentColorVar: string;
  sortOrder: number;
}

export interface HissaStoreState {
  version: 1;
  activeGroupId: string | null;
  groups: Group[];
  members: Member[];
  categories: ExpenseCategory[];
  expenses: Expense[];
  settlements: Settlement[];
}

export const DEFAULT_CATEGORY_TEMPLATES: ReadonlyArray<{
  key: string;
  title: string;
  icon: string;
  accentColorVar: string;
}> = [
  { key: 'hotel', title: 'Hotel', icon: '🏨', accentColorVar: 'var(--accent-hotel)' },
  { key: 'breakfast', title: 'Breakfast', icon: '☕', accentColorVar: 'var(--accent-breakfast)' },
  { key: 'movie', title: 'Movie', icon: '🎬', accentColorVar: 'var(--accent-movie)' },
  { key: 'travel', title: 'Travel', icon: '🚗', accentColorVar: 'var(--accent-travel)' },
  {
    key: 'restaurant',
    title: 'Restaurant / Cafe',
    icon: '🍽️',
    accentColorVar: 'var(--accent-restaurant)',
  },
];

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createEmptyState(): HissaStoreState {
  return {
    version: 1,
    activeGroupId: null,
    groups: [],
    members: [],
    categories: [],
    expenses: [],
    settlements: [],
  };
}

export function createSeedState(): HissaStoreState {
  const timestamp = nowIso();
  const today = timestamp.slice(0, 10);
  const groupId = 'group-mumbai-trip';
  const memberIds = ['member-golu', 'member-rahul', 'member-priya'];

  const group: Group = {
    id: groupId,
    name: 'Mumbai trip',
    adminUid: 'local-admin',
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const members: Member[] = [
    { id: 'member-golu', groupId, name: 'Golu', createdAt: timestamp },
    { id: 'member-rahul', groupId, name: 'Rahul', createdAt: timestamp },
    { id: 'member-priya', groupId, name: 'Priya', createdAt: timestamp },
  ];

  const categories: ExpenseCategory[] = DEFAULT_CATEGORY_TEMPLATES.map((template, index) => ({
    id: `cat-${template.key}`,
    groupId,
    title: template.title,
    icon: template.icon,
    accentColorVar: template.accentColorVar,
    sortOrder: index,
  }));

  const seedExpenses: Array<{
    id: string;
    categoryId: string;
    title: string;
    amountPaise: Paise;
    payerId: string;
  }> = [
    {
      id: 'exp-hotel',
      categoryId: 'cat-hotel',
      title: 'Hotel booking',
      amountPaise: 256_000,
      payerId: 'member-golu',
    },
    {
      id: 'exp-breakfast',
      categoryId: 'cat-breakfast',
      title: 'Breakfast',
      amountPaise: 36_200,
      payerId: 'member-rahul',
    },
    {
      id: 'exp-movie',
      categoryId: 'cat-movie',
      title: 'Movie tickets',
      amountPaise: 290_000,
      payerId: 'member-priya',
    },
    {
      id: 'exp-travel',
      categoryId: 'cat-travel',
      title: 'Local travel',
      amountPaise: 62_000,
      payerId: 'member-golu',
    },
    {
      id: 'exp-restaurant',
      categoryId: 'cat-restaurant',
      title: 'Restaurant / Cafe',
      amountPaise: 98_000,
      payerId: 'member-rahul',
    },
  ];

  const expenses: Expense[] = seedExpenses.map((item) => ({
    id: item.id,
    groupId,
    title: item.title,
    category: item.categoryId,
    amountPaise: item.amountPaise,
    date: today,
    payerId: item.payerId,
    participantIds: [...memberIds],
    participants: splitExpenseEqually(item.amountPaise, memberIds),
    createdAt: timestamp,
  }));

  return {
    version: 1,
    activeGroupId: groupId,
    groups: [group],
    members,
    categories,
    expenses,
    settlements: [],
  };
}

export function getGroupMembers(state: HissaStoreState, groupId: string): Member[] {
  return state.members.filter((m) => m.groupId === groupId);
}

export function getGroupCategories(state: HissaStoreState, groupId: string): ExpenseCategory[] {
  return state.categories
    .filter((c) => c.groupId === groupId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getGroupExpenses(state: HissaStoreState, groupId: string): Expense[] {
  return state.expenses.filter((e) => e.groupId === groupId);
}

export function getGroupTotalPaise(state: HissaStoreState, groupId: string): Paise {
  return state.expenses
    .filter((e) => e.groupId === groupId)
    .reduce((sum, e) => sum + e.amountPaise, 0);
}

export function getCategoryTotalPaise(
  state: HissaStoreState,
  groupId: string,
  categoryId: string,
): Paise {
  return state.expenses
    .filter((e) => e.groupId === groupId && e.category === categoryId)
    .reduce((sum, e) => sum + e.amountPaise, 0);
}

export function createGroupInState(
  state: HissaStoreState,
  name: string,
  initialMemberNames: readonly string[] = ['Golu'],
  adminUid = 'local-admin',
): HissaStoreState {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new Error('Group name cannot be empty.');
  }

  const timestamp = nowIso();
  const groupId = createId('group');

  const newGroup: Group = {
    id: groupId,
    name: trimmedName,
    adminUid,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const cleanedNames = initialMemberNames.map((n) => n.trim()).filter(Boolean);
  const memberNames = cleanedNames.length > 0 ? cleanedNames : ['Golu'];

  const newMembers: Member[] = memberNames.map((memberName) => ({
    id: createId('member'),
    groupId,
    name: memberName,
    createdAt: timestamp,
  }));

  const newCategories: ExpenseCategory[] = DEFAULT_CATEGORY_TEMPLATES.map((template, index) => ({
    id: `${groupId}-cat-${template.key}`,
    groupId,
    title: template.title,
    icon: template.icon,
    accentColorVar: template.accentColorVar,
    sortOrder: index,
  }));

  return {
    ...state,
    activeGroupId: groupId,
    groups: [...state.groups, newGroup],
    members: [...state.members, ...newMembers],
    categories: [...state.categories, ...newCategories],
  };
}

export function renameGroupInState(
  state: HissaStoreState,
  groupId: string,
  newName: string,
): HissaStoreState {
  const trimmed = newName.trim();
  if (!trimmed) {
    throw new Error('Group name cannot be empty.');
  }
  const timestamp = nowIso();
  return {
    ...state,
    groups: state.groups.map((g) =>
      g.id === groupId ? { ...g, name: trimmed, updatedAt: timestamp } : g,
    ),
  };
}

export function deleteGroupInState(state: HissaStoreState, groupId: string): HissaStoreState {
  const remainingGroups = state.groups.filter((g) => g.id !== groupId);
  const nextActiveGroupId =
    state.activeGroupId === groupId ? (remainingGroups[0]?.id ?? null) : state.activeGroupId;

  return {
    ...state,
    activeGroupId: nextActiveGroupId,
    groups: remainingGroups,
    members: state.members.filter((m) => m.groupId !== groupId),
    categories: state.categories.filter((c) => c.groupId !== groupId),
    expenses: state.expenses.filter((e) => e.groupId !== groupId),
    settlements: state.settlements.filter((s) => s.groupId !== groupId),
  };
}

export function addMemberInState(
  state: HissaStoreState,
  groupId: string,
  name: string,
): HissaStoreState {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('Member name cannot be empty.');
  }
  if (!state.groups.some((g) => g.id === groupId)) {
    throw new Error(`Unknown group ID: "${groupId}".`);
  }

  const newMember: Member = {
    id: createId('member'),
    groupId,
    name: trimmed,
    createdAt: nowIso(),
  };

  return {
    ...state,
    members: [...state.members, newMember],
  };
}

export function renameMemberInState(
  state: HissaStoreState,
  memberId: string,
  newName: string,
): HissaStoreState {
  const trimmed = newName.trim();
  if (!trimmed) {
    throw new Error('Member name cannot be empty.');
  }
  return {
    ...state,
    members: state.members.map((m) => (m.id === memberId ? { ...m, name: trimmed } : m)),
  };
}

export function canRemoveMember(state: HissaStoreState, memberId: string): {
  allowed: boolean;
  reason?: string;
} {
  const member = state.members.find((m) => m.id === memberId);
  if (!member) {
    return { allowed: false, reason: 'Member not found.' };
  }

  const groupMembers = getGroupMembers(state, member.groupId);
  if (groupMembers.length <= 1) {
    return { allowed: false, reason: 'A group must have at least one member.' };
  }

  const usedInExpense = state.expenses.some(
    (e) =>
      e.groupId === member.groupId &&
      (e.payerId === memberId || e.participantIds.includes(memberId)),
  );
  if (usedInExpense) {
    return {
      allowed: false,
      reason: `${member.name} is included in existing expenses and cannot be removed.`,
    };
  }

  const usedInSettlement = state.settlements.some(
    (s) =>
      s.groupId === member.groupId &&
      (s.fromMemberId === memberId || s.toMemberId === memberId),
  );
  if (usedInSettlement) {
    return {
      allowed: false,
      reason: `${member.name} is referenced in existing settlements and cannot be removed.`,
    };
  }

  return { allowed: true };
}

export function removeMemberInState(state: HissaStoreState, memberId: string): HissaStoreState {
  const check = canRemoveMember(state, memberId);
  if (!check.allowed) {
    throw new Error(check.reason ?? 'Cannot remove member.');
  }
  return {
    ...state,
    members: state.members.filter((m) => m.id !== memberId),
  };
}
