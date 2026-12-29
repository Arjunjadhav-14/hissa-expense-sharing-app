import { createEmptyState, type HissaStoreState } from './appState';
import { filterStateForAdmin, prepareOwnedLocalState } from './accountIsolation';

export interface HydrationMergeInput {
  remoteState: HissaStoreState | null;
  localState: HissaStoreState;
  /** Groups edited locally (including while signed out or while hydration is in flight). */
  changedGroupIds: readonly string[];
  /** Groups explicitly deleted locally; these must not be resurrected from cloud. */
  deletedGroupIds: readonly string[];
  /** True when the user chose "Delete All Data" locally and local state is empty. */
  localWiped: boolean;
  /** Signed-in admin UID used to verify ownership before merging or syncing any group. */
  adminUid: string | null;
}

export interface HydrationMergeResult {
  state: HissaStoreState;
  /** Groups whose local data must be pushed to Firestore after hydration. */
  dirtyGroupIds: string[];
  /** Remote group IDs that must be deleted because they were removed locally. */
  deletedRemoteGroupIds: string[];
}

function entitiesForGroups<T extends { groupId: string }>(
  entities: readonly T[],
  groupIds: ReadonlySet<string>,
): T[] {
  return entities.filter((entity) => groupIds.has(entity.groupId));
}

/**
 * Reconciles a freshly loaded Firestore snapshot with local-only edits made
 * while this account was signed in.
 *
 * Isolation rules:
 * - Both remote and local inputs are filtered to `adminUid` before anything else.
 * - Foreign-owned groups are never displayed, merged, stamped, or uploaded.
 * - Remote groups untouched locally win with their remote data (cloud data kept).
 * - Locally edited groups win with their local data (local edits never discarded).
 * - Local-only groups from this account's namespace are preserved and queued for upload.
 * - Locally deleted groups are excluded and queued for remote deletion.
 * - "Delete All Data" wipes only this account's local and cloud trees.
 */
export function mergeHydratedStates(input: HydrationMergeInput): HydrationMergeResult {
  const { remoteState, localState, changedGroupIds, deletedGroupIds, localWiped, adminUid } = input;

  if (!adminUid) {
    return {
      state: localState,
      dirtyGroupIds: [],
      deletedRemoteGroupIds: [],
    };
  }

  const ownedRemoteState = remoteState
    ? filterStateForAdmin(remoteState, adminUid)
    : null;
  const ownedLocalState = prepareOwnedLocalState(localState, adminUid);

  if (localWiped) {
    const remoteGroupIds = (ownedRemoteState?.groups ?? []).map((group) => group.id);
    const localGroupIds = ownedLocalState.groups.map((group) => group.id);
    return {
      state: createEmptyState(),
      dirtyGroupIds: [],
      deletedRemoteGroupIds: Array.from(new Set([...remoteGroupIds, ...localGroupIds])),
    };
  }

  const deleted = new Set(deletedGroupIds);
  const changed = new Set(changedGroupIds);
  const remoteGroupsById = new Map((ownedRemoteState?.groups ?? []).map((group) => [group.id, group]));
  const localGroupsById = new Map(ownedLocalState.groups.map((group) => [group.id, group]));

  if (!ownedRemoteState) {
    return {
      state: ownedLocalState,
      dirtyGroupIds: ownedLocalState.groups.map((group) => group.id),
      deletedRemoteGroupIds: Array.from(deleted).filter((id) => remoteGroupsById.has(id)),
    };
  }

  const includedGroupIds = new Set<string>();
  const localSourceGroupIds = new Set<string>();
  const dirtyGroupIds = new Set<string>();

  for (const remoteGroup of ownedRemoteState.groups) {
    if (deleted.has(remoteGroup.id)) {
      continue;
    }
    includedGroupIds.add(remoteGroup.id);
    if (changed.has(remoteGroup.id) && localGroupsById.has(remoteGroup.id)) {
      localSourceGroupIds.add(remoteGroup.id);
      dirtyGroupIds.add(remoteGroup.id);
    }
  }

  for (const localGroup of ownedLocalState.groups) {
    if (deleted.has(localGroup.id) || includedGroupIds.has(localGroup.id)) {
      continue;
    }
    includedGroupIds.add(localGroup.id);
    localSourceGroupIds.add(localGroup.id);
    dirtyGroupIds.add(localGroup.id);
  }

  const pickEntities = <T extends { groupId: string }>(
    remoteEntities: readonly T[],
    localEntities: readonly T[],
  ): T[] => [
    ...entitiesForGroups(remoteEntities, includedGroupIds).filter(
      (entity) => !localSourceGroupIds.has(entity.groupId),
    ),
    ...entitiesForGroups(localEntities, localSourceGroupIds),
  ];

  const remoteGroupList = ownedRemoteState.groups
    .filter((group) => includedGroupIds.has(group.id))
    .map((group) => (localSourceGroupIds.has(group.id) ? localGroupsById.get(group.id)! : group));
  const localOnlyGroups = ownedLocalState.groups.filter(
    (group) => !remoteGroupsById.has(group.id) && includedGroupIds.has(group.id),
  );

  return {
    state: {
      version: 1,
      activeGroupId:
        ownedLocalState.activeGroupId && includedGroupIds.has(ownedLocalState.activeGroupId)
          ? ownedLocalState.activeGroupId
          : ownedRemoteState.activeGroupId && includedGroupIds.has(ownedRemoteState.activeGroupId)
            ? ownedRemoteState.activeGroupId
            : (remoteGroupList[0]?.id ?? localOnlyGroups[0]?.id ?? null),
      groups: [...remoteGroupList, ...localOnlyGroups],
      members: pickEntities(ownedRemoteState.members, ownedLocalState.members),
      categories: pickEntities(ownedRemoteState.categories, ownedLocalState.categories),
      expenses: pickEntities(ownedRemoteState.expenses, ownedLocalState.expenses),
      settlements: pickEntities(ownedRemoteState.settlements, ownedLocalState.settlements),
    },
    dirtyGroupIds: Array.from(dirtyGroupIds),
    deletedRemoteGroupIds: Array.from(deleted).filter((id) => remoteGroupsById.has(id)),
  };
}
