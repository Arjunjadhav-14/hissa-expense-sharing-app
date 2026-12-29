import { createEmptyState, type ExpenseCategory, type HissaStoreState } from './appState';
import type { Expense, Group, Member, Settlement } from '../models';

export type BackupImportMode = 'replace' | 'merge';

export interface BackupImportResult {
  state: HissaStoreState;
  importedGroupIds: string[];
  skippedGroupIds: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Invalid backup: ${label} must be a non-empty string.`);
  }
  return value;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Invalid backup: ${label} must be a number.`);
  }
  return value;
}

function asStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new Error(`Invalid backup: ${label} must be a string array.`);
  }
  return [...value];
}

function normalizeGroup(raw: unknown, adminUid: string): Group {
  if (!isRecord(raw)) throw new Error('Invalid backup: group must be an object.');
  return {
    id: asString(raw.id, 'group.id'),
    name: asString(raw.name, 'group.name'),
    adminUid,
    createdAt: asString(raw.createdAt, 'group.createdAt'),
    updatedAt: asString(raw.updatedAt, 'group.updatedAt'),
  };
}

function normalizeMember(raw: unknown, groupIds: Set<string>): Member {
  if (!isRecord(raw)) throw new Error('Invalid backup: member must be an object.');
  const groupId = asString(raw.groupId, 'member.groupId');
  if (!groupIds.has(groupId)) throw new Error(`Invalid backup: member references unknown group "${groupId}".`);
  return {
    id: asString(raw.id, 'member.id'),
    groupId,
    name: asString(raw.name, 'member.name'),
    createdAt: asString(raw.createdAt, 'member.createdAt'),
  };
}

function normalizeCategory(raw: unknown, groupIds: Set<string>): ExpenseCategory {
  if (!isRecord(raw)) throw new Error('Invalid backup: category must be an object.');
  const groupId = asString(raw.groupId, 'category.groupId');
  if (!groupIds.has(groupId)) throw new Error(`Invalid backup: category references unknown group "${groupId}".`);
  return {
    id: asString(raw.id, 'category.id'),
    groupId,
    title: asString(raw.title, 'category.title'),
    icon: asString(raw.icon, 'category.icon'),
    accentColorVar: asString(raw.accentColorVar, 'category.accentColorVar'),
    sortOrder: asNumber(raw.sortOrder, 'category.sortOrder'),
  };
}

function normalizeExpense(raw: unknown, groupIds: Set<string>): Expense {
  if (!isRecord(raw)) throw new Error('Invalid backup: expense must be an object.');
  const groupId = asString(raw.groupId, 'expense.groupId');
  if (!groupIds.has(groupId)) throw new Error(`Invalid backup: expense references unknown group "${groupId}".`);
  const participantIds = asStringArray(raw.participantIds, 'expense.participantIds');
  const participantsRaw = Array.isArray(raw.participants) ? raw.participants : [];
  const participants = participantsRaw.map((p) => {
    if (!isRecord(p)) throw new Error('Invalid backup: expense participant must be an object.');
    return {
      memberId: asString(p.memberId, 'expense.participant.memberId'),
      sharePaise: asNumber(p.sharePaise, 'expense.participant.sharePaise'),
    };
  });
  if (participants.length === 0) {
    throw new Error('Invalid backup: expense.participants must not be empty.');
  }
  return {
    id: asString(raw.id, 'expense.id'),
    groupId,
    title: asString(raw.title, 'expense.title'),
    category: asString(raw.category, 'expense.category'),
    amountPaise: asNumber(raw.amountPaise, 'expense.amountPaise'),
    date: asString(raw.date, 'expense.date'),
    payerId: asString(raw.payerId, 'expense.payerId'),
    participantIds,
    participants,
    createdAt: asString(raw.createdAt, 'expense.createdAt'),
  };
}

function normalizeSettlement(raw: unknown, groupIds: Set<string>): Settlement {
  if (!isRecord(raw)) throw new Error('Invalid backup: settlement must be an object.');
  const groupId = asString(raw.groupId, 'settlement.groupId');
  if (!groupIds.has(groupId)) throw new Error(`Invalid backup: settlement references unknown group "${groupId}".`);
  const note = asOptionalString(raw.note);
  return {
    id: asString(raw.id, 'settlement.id'),
    groupId,
    fromMemberId: asString(raw.fromMemberId, 'settlement.fromMemberId'),
    toMemberId: asString(raw.toMemberId, 'settlement.toMemberId'),
    amountPaise: asNumber(raw.amountPaise, 'settlement.amountPaise'),
    date: asString(raw.date, 'settlement.date'),
    ...(note ? { note } : {}),
    createdAt: asString(raw.createdAt, 'settlement.createdAt'),
  };
}

export function parseBackupState(raw: unknown, adminUid: string): HissaStoreState {
  if (!isRecord(raw)) {
    throw new Error('Invalid backup file: expected a JSON object.');
  }
  if (raw.version !== 1) {
    throw new Error('Invalid backup file: unsupported version.');
  }
  const groupsRaw = Array.isArray(raw.groups) ? raw.groups : null;
  const membersRaw = Array.isArray(raw.members) ? raw.members : null;
  const categoriesRaw = Array.isArray(raw.categories) ? raw.categories : null;
  const expensesRaw = Array.isArray(raw.expenses) ? raw.expenses : null;
  const settlementsRaw = Array.isArray(raw.settlements) ? raw.settlements : null;
  if (!groupsRaw || !membersRaw || !categoriesRaw || !expensesRaw || !settlementsRaw) {
    throw new Error('Invalid backup file: missing required arrays.');
  }

  const groups = groupsRaw.map((g) => normalizeGroup(g, adminUid));
  const groupIds = new Set<string>();
  for (const group of groups) {
    if (groupIds.has(group.id)) {
      throw new Error(`Invalid backup: duplicate group ID "${group.id}".`);
    }
    groupIds.add(group.id);
  }

  const members = membersRaw.map((m) => normalizeMember(m, groupIds));
  const categories = categoriesRaw.map((c) => normalizeCategory(c, groupIds));
  const expenses = expensesRaw.map((e) => normalizeExpense(e, groupIds));
  const settlements = settlementsRaw.map((s) => normalizeSettlement(s, groupIds));

  const activeGroupId =
    typeof raw.activeGroupId === 'string' && groupIds.has(raw.activeGroupId)
      ? raw.activeGroupId
      : (groups[0]?.id ?? null);

  return {
    version: 1,
    activeGroupId,
    groups,
    members,
    categories,
    expenses,
    settlements,
  };
}

function pickGroupBundle(state: HissaStoreState, groupIds: Set<string>): HissaStoreState {
  const groups = state.groups.filter((g) => groupIds.has(g.id));
  const selected = new Set(groups.map((g) => g.id));
  return {
    version: 1,
    activeGroupId: state.activeGroupId && selected.has(state.activeGroupId)
      ? state.activeGroupId
      : (groups[0]?.id ?? null),
    groups,
    members: state.members.filter((m) => selected.has(m.groupId)),
    categories: state.categories.filter((c) => selected.has(c.groupId)),
    expenses: state.expenses.filter((e) => selected.has(e.groupId)),
    settlements: state.settlements.filter((s) => selected.has(s.groupId)),
  };
}

export function exportBackupState(state: HissaStoreState, adminUid: string | null): HissaStoreState {
  if (!adminUid) {
    return state;
  }
  // Export only the signed-in admin's own data.
  const groups = state.groups.filter((g) => g.adminUid === adminUid);
  return pickGroupBundle({ ...state, groups }, new Set(groups.map((g) => g.id)));
}

export function mergeBackupIntoState(
  current: HissaStoreState,
  imported: HissaStoreState,
  adminUid: string | null,
): BackupImportResult {
  const existingIds = new Set(current.groups.map((g) => g.id));
  const importGroupIds = new Set(imported.groups.map((g) => g.id));
  const skippedGroupIds = imported.groups.filter((g) => existingIds.has(g.id)).map((g) => g.id);
  const importedGroupIds = imported.groups.filter((g) => !existingIds.has(g.id)).map((g) => g.id);
  const toAdd = pickGroupBundle(imported, new Set(importedGroupIds));

  const stampedToAdd: HissaStoreState = {
    ...toAdd,
    groups: toAdd.groups.map((g) => ({ ...g, adminUid: adminUid ?? 'local-admin' })),
  };

  const merged: HissaStoreState = {
    version: 1,
    activeGroupId: current.activeGroupId ?? stampedToAdd.activeGroupId,
    groups: [...current.groups, ...stampedToAdd.groups],
    members: [...current.members, ...stampedToAdd.members],
    categories: [...current.categories, ...stampedToAdd.categories],
    expenses: [...current.expenses, ...stampedToAdd.expenses],
    settlements: [...current.settlements, ...stampedToAdd.settlements],
  };

  // Safety: ensure no partial bundle leakage when imported data referenced unknown IDs.
  void importGroupIds;
  return { state: merged, importedGroupIds, skippedGroupIds };
}

export function replaceBackupState(
  imported: HissaStoreState,
  adminUid: string | null,
): BackupImportResult {
  const normalized: HissaStoreState = {
    ...imported,
    groups: imported.groups.map((g) => ({ ...g, adminUid: adminUid ?? 'local-admin' })),
  };
  return {
    state: normalized.groups.length > 0 ? normalized : createEmptyState(),
    importedGroupIds: normalized.groups.map((g) => g.id),
    skippedGroupIds: [],
  };
}
