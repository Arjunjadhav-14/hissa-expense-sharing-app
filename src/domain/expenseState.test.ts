import { describe, expect, it } from 'vitest';
import {
  createSeedState,
  getCategoryTotalPaise,
  getGroupTotalPaise,
} from './appState';
import {
  addCategoryInState,
  addExpenseInState,
  canDeleteCategory,
  deleteCategoryInState,
  deleteExpenseInState,
  updateCategoryInState,
  updateExpenseInState,
} from './expenseState';

describe('expenseState', () => {
  it('adds, updates, and deletes an empty category', () => {
    let state = createSeedState();
    const groupId = state.activeGroupId!;

    state = addCategoryInState(state, groupId, {
      title: 'Shopping',
      icon: '🛍️',
      accentColorVar: 'var(--accent-movie)',
    });

    const shopping = state.categories.find((c) => c.title === 'Shopping')!;
    expect(shopping).toBeDefined();

    state = updateCategoryInState(state, shopping.id, {
      title: 'Souvenirs',
      icon: '🎁',
      accentColorVar: 'var(--accent-hotel)',
    });
    expect(state.categories.find((c) => c.id === shopping.id)?.title).toBe('Souvenirs');

    expect(canDeleteCategory(state, shopping.id).allowed).toBe(true);
    state = deleteCategoryInState(state, shopping.id);
    expect(state.categories.find((c) => c.id === shopping.id)).toBeUndefined();
  });

  it('blocks deleting a category that has expenses', () => {
    const state = createSeedState();
    expect(canDeleteCategory(state, 'cat-hotel').allowed).toBe(false);
    expect(() => deleteCategoryInState(state, 'cat-hotel')).toThrow();
  });

  it('adds, updates, and deletes an expense with payer separate from participants', () => {
    let state = createSeedState();
    const groupId = state.activeGroupId!;
    const beforeTotal = getGroupTotalPaise(state, groupId);

    // Golu pays ₹100.00 split only between Rahul & Priya (payer NOT in participants)
    state = addExpenseInState(state, groupId, {
      title: 'Snacks for friends',
      categoryId: 'cat-breakfast',
      amountPaise: 10_000,
      date: '2026-12-28',
      payerId: 'member-golu',
      participantIds: ['member-rahul', 'member-priya'],
    });

    const added = state.expenses.find((e) => e.title === 'Snacks for friends')!;
    expect(added.payerId).toBe('member-golu');
    expect(added.participants).toEqual([
      { memberId: 'member-priya', sharePaise: 5_000 },
      { memberId: 'member-rahul', sharePaise: 5_000 },
    ]);
    expect(getGroupTotalPaise(state, groupId)).toBe(beforeTotal + 10_000);
    expect(getCategoryTotalPaise(state, groupId, 'cat-breakfast')).toBe(46_200);

    // Update amount to ₹100.01 split among all 3 members
    state = updateExpenseInState(state, added.id, {
      title: 'Snacks updated',
      categoryId: 'cat-breakfast',
      amountPaise: 10_001,
      date: '2026-12-28',
      payerId: 'member-rahul',
      participantIds: ['member-golu', 'member-rahul', 'member-priya'],
    });

    const updated = state.expenses.find((e) => e.id === added.id)!;
    expect(updated.payerId).toBe('member-rahul');
    const sumShares = updated.participants.reduce((s, p) => s + p.sharePaise, 0);
    expect(sumShares).toBe(10_001);

    state = deleteExpenseInState(state, added.id);
    expect(getGroupTotalPaise(state, groupId)).toBe(beforeTotal);
  });

  it('rejects expenses with no participants or unknown payer', () => {
    const state = createSeedState();
    const groupId = state.activeGroupId!;

    expect(() =>
      addExpenseInState(state, groupId, {
        title: 'Bad',
        categoryId: 'cat-hotel',
        amountPaise: 1000,
        date: '2026-12-28',
        payerId: 'member-golu',
        participantIds: [],
      }),
    ).toThrow();

    expect(() =>
      addExpenseInState(state, groupId, {
        title: 'Bad',
        categoryId: 'cat-hotel',
        amountPaise: 1000,
        date: '2026-12-28',
        payerId: 'non-existent',
        participantIds: ['member-golu'],
      }),
    ).toThrow();
  });
﻿
  it('adds an exact-rupee custom split and preserves shares', () => {
    let state = createSeedState();
    const groupId = state.activeGroupId!;

    state = addExpenseInState(state, groupId, {
      title: 'Taxi',
      categoryId: 'cat-travel',
      amountPaise: 300_00,
      date: '2026-12-28',
      payerId: 'member-golu',
      participantIds: ['member-golu', 'member-rahul', 'member-priya'],
      splitMode: 'exact',
      exactSharesPaise: {
        'member-golu': 100_00,
        'member-rahul': 150_00,
        'member-priya': 50_00,
      },
    });

    const added = state.expenses.find((e) => e.title === 'Taxi')!;
    expect(added.participants).toEqual([
      { memberId: 'member-golu', sharePaise: 100_00 },
      { memberId: 'member-priya', sharePaise: 50_00 },
      { memberId: 'member-rahul', sharePaise: 150_00 },
    ]);
    expect(added.participantIds).toEqual(['member-golu', 'member-priya', 'member-rahul']);
  });

  it('rejects exact splits that do not add up or are not whole rupees', () => {
    const state = createSeedState();
    const groupId = state.activeGroupId!;

    expect(() =>
      addExpenseInState(state, groupId, {
        title: 'Bad exact',
        categoryId: 'cat-travel',
        amountPaise: 300_00,
        date: '2026-12-28',
        payerId: 'member-golu',
        participantIds: ['member-golu', 'member-rahul'],
        splitMode: 'exact',
        exactSharesPaise: { 'member-golu': 100_00, 'member-rahul': 100_00 },
      }),
    ).toThrow(/must add up/i);

    expect(() =>
      addExpenseInState(state, groupId, {
        title: 'Bad exact paise',
        categoryId: 'cat-travel',
        amountPaise: 300_00,
        date: '2026-12-28',
        payerId: 'member-golu',
        participantIds: ['member-golu', 'member-rahul'],
        splitMode: 'exact',
        exactSharesPaise: { 'member-golu': 100_50, 'member-rahul': 199_50 },
      }),
    ).toThrow(/whole rupees/i);
  });

});
