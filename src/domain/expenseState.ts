import type { Expense, Paise } from '../models';
import {
  createId,
  type ExpenseCategory,
  type HissaStoreState,
} from './appState';
import { buildExactExpenseShares, splitExpenseEqually, type SplitMode } from './splitExpense';

export interface CategoryInput {
  title: string;
  icon: string;
  accentColorVar: string;
}

export interface ExpenseInput {
  title: string;
  categoryId: string;
  amountPaise: Paise;
  date: string;
  payerId: string;
  participantIds: readonly string[];
  splitMode?: SplitMode;
  exactSharesPaise?: Readonly<Record<string, Paise>>;
}

export function addCategoryInState(
  state: HissaStoreState,
  groupId: string,
  input: CategoryInput,
): HissaStoreState {
  const title = input.title.trim();
  if (!title) {
    throw new Error('Category name cannot be empty.');
  }
  if (!state.groups.some((g) => g.id === groupId)) {
    throw new Error(`Unknown group ID: "${groupId}".`);
  }

  const groupCategories = state.categories.filter((c) => c.groupId === groupId);
  const nextOrder =
    groupCategories.length > 0
      ? Math.max(...groupCategories.map((c) => c.sortOrder)) + 1
      : 0;

  const newCategory: ExpenseCategory = {
    id: createId('cat'),
    groupId,
    title,
    icon: input.icon.trim() || '📦',
    accentColorVar: input.accentColorVar || 'var(--accent-travel)',
    sortOrder: nextOrder,
  };

  return {
    ...state,
    categories: [...state.categories, newCategory],
  };
}

export function updateCategoryInState(
  state: HissaStoreState,
  categoryId: string,
  input: CategoryInput,
): HissaStoreState {
  const title = input.title.trim();
  if (!title) {
    throw new Error('Category name cannot be empty.');
  }
  return {
    ...state,
    categories: state.categories.map((category) =>
      category.id === categoryId
        ? {
            ...category,
            title,
            icon: input.icon.trim() || category.icon,
            accentColorVar: input.accentColorVar || category.accentColorVar,
          }
        : category,
    ),
  };
}

export function canDeleteCategory(
  state: HissaStoreState,
  categoryId: string,
): { allowed: boolean; reason?: string } {
  const category = state.categories.find((c) => c.id === categoryId);
  if (!category) {
    return { allowed: false, reason: 'Category not found.' };
  }
  const hasExpenses = state.expenses.some((e) => e.category === categoryId);
  if (hasExpenses) {
    return {
      allowed: false,
      reason: `"${category.title}" has expenses. Delete or move them first.`,
    };
  }
  return { allowed: true };
}

export function deleteCategoryInState(
  state: HissaStoreState,
  categoryId: string,
): HissaStoreState {
  const check = canDeleteCategory(state, categoryId);
  if (!check.allowed) {
    throw new Error(check.reason ?? 'Cannot delete category.');
  }
  return {
    ...state,
    categories: state.categories.filter((c) => c.id !== categoryId),
  };
}

function validateExpenseParticipants(
  state: HissaStoreState,
  groupId: string,
  payerId: string,
  participantIds: readonly string[],
): void {
  const groupMemberIds = new Set(
    state.members.filter((m) => m.groupId === groupId).map((m) => m.id),
  );
  if (!groupMemberIds.has(payerId)) {
    throw new Error('Selected payer does not belong to this group.');
  }
  if (participantIds.length === 0) {
    throw new Error('Select at least one person to share this expense.');
  }
  for (const id of participantIds) {
    if (!groupMemberIds.has(id)) {
      throw new Error(`Participant "${id}" does not belong to this group.`);
    }
  }
}

function resolveParticipants(input: ExpenseInput): Expense['participants'] {
  return input.splitMode === 'exact'
    ? buildExactExpenseShares(input.amountPaise, input.participantIds, input.exactSharesPaise ?? {})
    : splitExpenseEqually(input.amountPaise, input.participantIds);
}

export function addExpenseInState(
  state: HissaStoreState,
  groupId: string,
  input: ExpenseInput,
): HissaStoreState {
  const title = input.title.trim();
  if (!title) {
    throw new Error('Expense title cannot be empty.');
  }
  if (!state.categories.some((c) => c.id === input.categoryId && c.groupId === groupId)) {
    throw new Error('Selected category does not belong to this group.');
  }
  validateExpenseParticipants(state, groupId, input.payerId, input.participantIds);

  const participants = resolveParticipants(input);
  const newExpense: Expense = {
    id: createId('exp'),
    groupId,
    title,
    category: input.categoryId,
    amountPaise: input.amountPaise,
    date: input.date || new Date().toISOString().slice(0, 10),
    payerId: input.payerId,
    participantIds: participants.map((p) => p.memberId),
    participants,
    createdAt: new Date().toISOString(),
  };

  return {
    ...state,
    expenses: [...state.expenses, newExpense],
  };
}

export function updateExpenseInState(
  state: HissaStoreState,
  expenseId: string,
  input: ExpenseInput,
): HissaStoreState {
  const existing = state.expenses.find((e) => e.id === expenseId);
  if (!existing) {
    throw new Error(`Unknown expense ID: "${expenseId}".`);
  }
  const title = input.title.trim();
  if (!title) {
    throw new Error('Expense title cannot be empty.');
  }
  if (
    !state.categories.some(
      (c) => c.id === input.categoryId && c.groupId === existing.groupId,
    )
  ) {
    throw new Error('Selected category does not belong to this group.');
  }
  validateExpenseParticipants(state, existing.groupId, input.payerId, input.participantIds);

  const participants = resolveParticipants(input);

  return {
    ...state,
    expenses: state.expenses.map((expense) =>
      expense.id === expenseId
        ? {
            ...expense,
            title,
            category: input.categoryId,
            amountPaise: input.amountPaise,
            date: input.date || expense.date,
            payerId: input.payerId,
            participantIds: participants.map((p) => p.memberId),
            participants,
          }
        : expense,
    ),
  };
}

export function deleteExpenseInState(
  state: HissaStoreState,
  expenseId: string,
): HissaStoreState {
  return {
    ...state,
    expenses: state.expenses.filter((e) => e.id !== expenseId),
  };
}
