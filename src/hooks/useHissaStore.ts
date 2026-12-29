import { useEffect, useRef, useState } from 'react';
import {
  addCategoryInState,
  addExpenseInState,
  addMemberInState,
  addSettlementInState,
  createEmptyState,
  createGroupInState,
  deleteCategoryInState,
  deleteExpenseInState,
  deleteGroupInState,
  deleteSettlementInState,
  filterStateForAdmin,
  getGroupCategories,
  getGroupExpenses,
  getGroupMembers,
  getGroupSettlements,
  isGroupOwnedByAdmin,
  mergeBackupIntoState,
  mergeHydratedStates,
  parseBackupState,
  removeMemberInState,
  renameGroupInState,
  renameMemberInState,
  replaceBackupState,
  updateCategoryInState,
  updateExpenseInState,
  type CategoryInput,
  type ExpenseInput,
  type HissaStoreState,
  type SettlementInput,
} from '../domain';
import { isFirebaseConfigured } from '../services/firebaseConfig';
import {
  deleteGroupFromFirestore,
  loadAdminStateFromFirestore,
  syncGroupToFirestore,
} from '../services/firestoreRepository';
import { loadStoreState, saveStoreState } from '../services/localStorageService';

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

function syncErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export function useHissaStore(adminUid: string | null = null) {
  const [state, setState] = useState<HissaStoreState>(() => loadStoreState(adminUid));
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [hydrationRetryToken, setHydrationRetryToken] = useState(0);
  const [pushRetryToken, setPushRetryToken] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;

  const hydratedUidRef = useRef<string | null>(null);
  const dirtyGroupIdsRef = useRef<Set<string>>(new Set());
  const changedGroupIdsRef = useRef<Set<string>>(new Set());
  const deletedGroupIdsRef = useRef<Set<string>>(new Set());
  const pendingRemoteDeletesRef = useRef<Set<string>>(new Set());
  const localWipedRef = useRef(false);
  const groupRevisionRef = useRef<Map<string, number>>(new Map());
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeUidRef = useRef<string | null>(adminUid);

  /** Bumped on sign-out or account switch so stale async results are discarded. */
  const syncEpochRef = useRef(0);
  const pushInFlightRef = useRef(false);
  const pushPromiseRef = useRef<Promise<void> | null>(null);
  const pushAgainRef = useRef(false);

  const isCloudActive = () => Boolean(adminUid && isFirebaseConfigured());

  const clearPendingSync = () => {
    syncEpochRef.current += 1;
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    hydratedUidRef.current = null;
    dirtyGroupIdsRef.current.clear();
    changedGroupIdsRef.current.clear();
    deletedGroupIdsRef.current.clear();
    pendingRemoteDeletesRef.current.clear();
    localWipedRef.current = false;
    groupRevisionRef.current.clear();
    pushInFlightRef.current = false;
    pushPromiseRef.current = null;
    pushAgainRef.current = false;
  };

  // Cancel and isolate any previous account's sync state on sign-out / switch.
  useEffect(() => {
    if (activeUidRef.current !== adminUid) {
      activeUidRef.current = adminUid;
      clearPendingSync();
    }
  }, [adminUid]);

  const canModifyGroup = (groupId: string | undefined): boolean => {
    if (!groupId) {
      return false;
    }
    return !adminUid || isGroupOwnedByAdmin(stateRef.current, groupId, adminUid);
  };

  // Always persist locally into this account's own namespace for offline-safe state.
  useEffect(() => {
    saveStoreState(state, adminUid);
  }, [state, adminUid]);

  const markGroupLocallyChanged = (groupId: string | undefined) => {
    if (!canModifyGroup(groupId) || !groupId) {
      return;
    }
    changedGroupIdsRef.current.add(groupId);
    deletedGroupIdsRef.current.delete(groupId);
    localWipedRef.current = false;
    groupRevisionRef.current.set(groupId, (groupRevisionRef.current.get(groupId) ?? 0) + 1);
    if (isCloudActive()) {
      dirtyGroupIdsRef.current.add(groupId);
      if (pushInFlightRef.current) {
        pushAgainRef.current = true;
      }
    }
  };

  /** Single-flight push queue. Always settles to 'synced' or 'error'. */
  const pushDirtyGroups = (uid: string): Promise<void> => {
    if (pushInFlightRef.current) {
      pushAgainRef.current = true;
      return pushPromiseRef.current ?? Promise.resolve();
    }

    const epoch = syncEpochRef.current;
    const currentState = filterStateForAdmin(stateRef.current, uid);
    const groupIds = Array.from(dirtyGroupIdsRef.current).filter((id) =>
      currentState.groups.some((group) => group.id === id && group.adminUid === uid),
    );
    const pendingDeletes = Array.from(pendingRemoteDeletesRef.current).filter(
      (id) => !currentState.groups.some((group) => group.id === id),
    );

    if (groupIds.length === 0 && pendingDeletes.length === 0) {
      dirtyGroupIdsRef.current.clear();
      pendingRemoteDeletesRef.current.clear();
      if (epoch === syncEpochRef.current) {
        setSyncStatus('synced');
        setSyncError(null);
      }
      return Promise.resolve();
    }

    const revisions = new Map(groupIds.map((id) => [id, groupRevisionRef.current.get(id) ?? 0]));
    setSyncStatus('syncing');
    setSyncError(null);
    pushInFlightRef.current = true;

    const promise = (async () => {
      try {
        const results = await Promise.allSettled([
          ...groupIds.map((groupId) => {
            const group = currentState.groups.find((g) => g.id === groupId);
            if (!group) {
              return Promise.resolve();
            }
            return syncGroupToFirestore(
              uid,
              group,
              getGroupMembers(currentState, groupId),
              getGroupCategories(currentState, groupId),
              getGroupExpenses(currentState, groupId),
              getGroupSettlements(currentState, groupId),
            );
          }),
          ...pendingDeletes.map((groupId) => deleteGroupFromFirestore(uid, groupId)),
        ]);

        // Account switched while this push was in flight: discard stale results.
        if (epoch !== syncEpochRef.current) {
          return;
        }

        let firstError: unknown = null;
        let offset = 0;

        for (const groupId of groupIds) {
          const result = results[offset++];
          if (result.status === 'rejected') {
            firstError ??= result.reason;
            dirtyGroupIdsRef.current.add(groupId);
          } else if ((groupRevisionRef.current.get(groupId) ?? 0) !== revisions.get(groupId)) {
            // A newer local edit arrived while this push was in flight; keep it queued.
            dirtyGroupIdsRef.current.add(groupId);
          } else {
            dirtyGroupIdsRef.current.delete(groupId);
          }
        }

        for (const groupId of pendingDeletes) {
          const result = results[offset++];
          if (result.status === 'rejected') {
            firstError ??= result.reason;
            pendingRemoteDeletesRef.current.add(groupId);
          } else {
            pendingRemoteDeletesRef.current.delete(groupId);
          }
        }

        if (firstError !== null) {
          setSyncStatus('error');
          setSyncError(syncErrorMessage(firstError, 'Cloud sync failed.'));
        } else {
          setSyncStatus('synced');
          setSyncError(null);
        }
      } finally {
        pushInFlightRef.current = false;
        pushPromiseRef.current = null;
        if (epoch === syncEpochRef.current && pushAgainRef.current) {
          pushAgainRef.current = false;
          void pushDirtyGroups(uid);
        }
      }
    })();

    pushPromiseRef.current = promise;
    return promise;
  };

  // Hydrate from Firestore once per signed-in admin UID, merging instead of
  // overwriting any local edits made before or during hydration.
  useEffect(() => {
    if (!adminUid || !isFirebaseConfigured()) {
      clearPendingSync();
      setSyncStatus('local');
      setSyncError(null);
      return;
    }

    if (hydratedUidRef.current === adminUid) {
      return;
    }

    let cancelled = false;
    const epoch = syncEpochRef.current;
    setSyncStatus('syncing');
    setSyncError(null);

    loadAdminStateFromFirestore(adminUid)
      .then((remoteState) => {
        if (cancelled || epoch !== syncEpochRef.current) {
          return;
        }
        hydratedUidRef.current = adminUid;
        const merged = mergeHydratedStates({
          remoteState,
          localState: filterStateForAdmin(stateRef.current, adminUid),
          changedGroupIds: Array.from(changedGroupIdsRef.current),
          deletedGroupIds: Array.from(deletedGroupIdsRef.current),
          localWiped: localWipedRef.current,
          adminUid,
        });
        changedGroupIdsRef.current.clear();
        deletedGroupIdsRef.current.clear();
        localWipedRef.current = false;

        for (const groupId of merged.dirtyGroupIds) {
          dirtyGroupIdsRef.current.add(groupId);
        }
        for (const groupId of merged.deletedRemoteGroupIds) {
          pendingRemoteDeletesRef.current.add(groupId);
        }

        stateRef.current = merged.state;
        setState(merged.state);
        setSyncStatus('synced');
        setSyncError(null);

        if (dirtyGroupIdsRef.current.size > 0 || pendingRemoteDeletesRef.current.size > 0) {
          setPushRetryToken((token) => token + 1);
        }
      })
      .catch((err) => {
        if (cancelled || epoch !== syncEpochRef.current) {
          return;
        }
        setSyncStatus('error');
        setSyncError(syncErrorMessage(err, 'Failed to load cloud data.'));
      });

    return () => {
      cancelled = true;
    };
  }, [adminUid, hydrationRetryToken]);

  // Debounced push of dirty groups and queued deletions once hydration completes.
  useEffect(() => {
    if (!adminUid || !isFirebaseConfigured() || hydratedUidRef.current !== adminUid) {
      return;
    }
    if (dirtyGroupIdsRef.current.size === 0 && pendingRemoteDeletesRef.current.size === 0) {
      return;
    }

    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = setTimeout(() => {
      syncTimerRef.current = null;
      void pushDirtyGroups(adminUid);
    }, 500);

    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
    };
  }, [state, adminUid, pushRetryToken]);

  const retrySync = () => {
    if (!isCloudActive() || !adminUid) {
      return;
    }
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (hydratedUidRef.current !== adminUid) {
      setSyncStatus('syncing');
      setSyncError(null);
      setHydrationRetryToken((token) => token + 1);
      return;
    }
    if (pushInFlightRef.current) {
      pushAgainRef.current = true;
      return;
    }
    void pushDirtyGroups(adminUid);
  };

  const setActiveGroupId = (groupId: string) => {
    if (!canModifyGroup(groupId)) {
      return;
    }
    const next = state.groups.some((g) => g.id === groupId)
      ? { ...state, activeGroupId: groupId }
      : state;
    if (next !== state) {
      stateRef.current = next;
      setState(next);
    }
  };

  const createGroup = (name: string, memberNames?: readonly string[]) => {
    const next = createGroupInState(
      stateRef.current,
      name,
      memberNames,
      adminUid ?? 'local-admin',
    );
    stateRef.current = next;
    markGroupLocallyChanged(next.activeGroupId ?? undefined);
    setState(next);
  };

  const renameGroup = (groupId: string, newName: string) => {
    markGroupLocallyChanged(groupId);
    const next = renameGroupInState(stateRef.current, groupId, newName);
    stateRef.current = next;
    setState(next);
  };

  const deleteGroup = (groupId: string) => {
    if (!canModifyGroup(groupId)) {
      return;
    }
    dirtyGroupIdsRef.current.delete(groupId);
    changedGroupIdsRef.current.delete(groupId);
    deletedGroupIdsRef.current.add(groupId);
    if (isCloudActive()) {
      pendingRemoteDeletesRef.current.add(groupId);
    }
    const next = deleteGroupInState(stateRef.current, groupId);
    stateRef.current = next;
    setState(next);

    if (isCloudActive() && adminUid) {
      void pushDirtyGroups(adminUid);
    }
  };

  const addMember = (groupId: string, name: string) => {
    markGroupLocallyChanged(groupId);
    const next = addMemberInState(stateRef.current, groupId, name);
    stateRef.current = next;
    setState(next);
  };

  const renameMember = (memberId: string, newName: string) => {
    const member = state.members.find((m) => m.id === memberId);
    markGroupLocallyChanged(member?.groupId);
    const next = renameMemberInState(stateRef.current, memberId, newName);
    stateRef.current = next;
    setState(next);
  };

  const removeMember = (memberId: string) => {
    const member = state.members.find((m) => m.id === memberId);
    markGroupLocallyChanged(member?.groupId);
    const next = removeMemberInState(stateRef.current, memberId);
    stateRef.current = next;
    setState(next);
  };

  const addCategory = (groupId: string, input: CategoryInput) => {
    markGroupLocallyChanged(groupId);
    const next = addCategoryInState(stateRef.current, groupId, input);
    stateRef.current = next;
    setState(next);
  };

  const updateCategory = (categoryId: string, input: CategoryInput) => {
    const category = state.categories.find((c) => c.id === categoryId);
    markGroupLocallyChanged(category?.groupId);
    const next = updateCategoryInState(stateRef.current, categoryId, input);
    stateRef.current = next;
    setState(next);
  };

  const deleteCategory = (categoryId: string) => {
    const category = state.categories.find((c) => c.id === categoryId);
    markGroupLocallyChanged(category?.groupId);
    const next = deleteCategoryInState(stateRef.current, categoryId);
    stateRef.current = next;
    setState(next);
  };

  const addExpense = (groupId: string, input: ExpenseInput) => {
    markGroupLocallyChanged(groupId);
    const next = addExpenseInState(stateRef.current, groupId, input);
    stateRef.current = next;
    setState(next);
  };

  const updateExpense = (expenseId: string, input: ExpenseInput) => {
    const expense = state.expenses.find((e) => e.id === expenseId);
    markGroupLocallyChanged(expense?.groupId);
    const next = updateExpenseInState(stateRef.current, expenseId, input);
    stateRef.current = next;
    setState(next);
  };

  const deleteExpense = (expenseId: string) => {
    const expense = state.expenses.find((e) => e.id === expenseId);
    markGroupLocallyChanged(expense?.groupId);
    const next = deleteExpenseInState(stateRef.current, expenseId);
    stateRef.current = next;
    setState(next);
  };

  const addSettlement = (groupId: string, input: SettlementInput) => {
    markGroupLocallyChanged(groupId);
    const next = addSettlementInState(stateRef.current, groupId, input);
    stateRef.current = next;
    setState(next);
  };

  const deleteSettlement = (settlementId: string) => {
    const settlement = state.settlements.find((s) => s.id === settlementId);
    markGroupLocallyChanged(settlement?.groupId);
    const next = deleteSettlementInState(stateRef.current, settlementId);
    stateRef.current = next;
    setState(next);
  };

  const exportBackup = () => {
    const source = adminUid ? filterStateForAdmin(stateRef.current, adminUid) : stateRef.current;
    return {
      ...source,
      groups: source.groups.map((g) => ({ ...g, adminUid: adminUid ?? g.adminUid })),
    };
  };

  const importBackup = (raw: unknown, mode: 'replace' | 'merge') => {
    const imported = parseBackupState(raw, adminUid ?? 'local-admin');
    const current = adminUid ? filterStateForAdmin(stateRef.current, adminUid) : stateRef.current;

    if (mode === 'replace') {
      const result = replaceBackupState(imported, adminUid);
      const existingGroupIds = current.groups.map((g) => g.id);
      const importedIds = new Set(result.importedGroupIds);

      dirtyGroupIdsRef.current.clear();
      changedGroupIdsRef.current.clear();
      deletedGroupIdsRef.current.clear();
      localWipedRef.current = false;

      for (const groupId of existingGroupIds) {
        if (!importedIds.has(groupId)) {
          deletedGroupIdsRef.current.add(groupId);
          if (isCloudActive()) {
            pendingRemoteDeletesRef.current.add(groupId);
          }
        }
      }
      for (const groupId of result.importedGroupIds) {
        changedGroupIdsRef.current.add(groupId);
        if (isCloudActive()) {
          dirtyGroupIdsRef.current.add(groupId);
        }
        groupRevisionRef.current.set(groupId, (groupRevisionRef.current.get(groupId) ?? 0) + 1);
      }

      stateRef.current = result.state;
      setState(result.state);
      if (isCloudActive() && adminUid) {
        void pushDirtyGroups(adminUid);
      }
      return result;
    }

    const result = mergeBackupIntoState(current, imported, adminUid);
    for (const groupId of result.importedGroupIds) {
      changedGroupIdsRef.current.add(groupId);
      if (isCloudActive()) {
        dirtyGroupIdsRef.current.add(groupId);
      }
      groupRevisionRef.current.set(groupId, (groupRevisionRef.current.get(groupId) ?? 0) + 1);
    }
    stateRef.current = result.state;
    setState(result.state);
    if (isCloudActive() && adminUid) {
      void pushDirtyGroups(adminUid);
    }
    return result;
  };

  const deleteAllData = () => {
    const existingGroupIds = (adminUid ? filterStateForAdmin(state, adminUid) : state).groups.map(
      (g) => g.id,
    );
    dirtyGroupIdsRef.current.clear();
    changedGroupIdsRef.current.clear();
    deletedGroupIdsRef.current.clear();
    localWipedRef.current = true;
    const next = createEmptyState();
    stateRef.current = next;
    setState(next);

    if (isCloudActive() && adminUid) {
      for (const groupId of existingGroupIds) {
        pendingRemoteDeletesRef.current.add(groupId);
      }
      void pushDirtyGroups(adminUid);
    }
  };

  return {
    state,
    syncStatus,
    syncError,
    retrySync,
    setActiveGroupId,
    createGroup,
    renameGroup,
    deleteGroup,
    addMember,
    renameMember,
    removeMember,
    addCategory,
    updateCategory,
    deleteCategory,
    addExpense,
    updateExpense,
    deleteExpense,
    addSettlement,
    deleteSettlement,
    exportBackup,
    importBackup,
    deleteAllData,
  };
}
