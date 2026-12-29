import type { HissaStoreState } from './appState';

/** Reserved for anonymous/local-mode data; never read for a signed-in admin UID. */
export const ANONYMOUS_STORAGE_KEY = 'hissa-store-v1';

/**
 * Each Firebase admin UID gets its own localStorage namespace so one account
 * can never read, inherit, or upload another account's local groups.
 */
export function accountStorageKey(adminUid: string | null): string {
  return adminUid ? `${ANONYMOUS_STORAGE_KEY}::${adminUid}` : ANONYMOUS_STORAGE_KEY;
}

function entitiesForGroups<T extends { groupId: string }>(
  entities: readonly T[],
  groupIds: ReadonlySet<string>,
): T[] {
  return entities.filter((entity) => groupIds.has(entity.groupId));
}

/**
 * Returns only groups whose `adminUid` matches the authenticated admin, along
 * with their members, categories, expenses, and settlements. Any foreign group
 * or orphaned entity is excluded before display, persistence, or cloud sync.
 */
export function filterStateForAdmin(
  state: HissaStoreState,
  adminUid: string,
): HissaStoreState {
  const ownedGroupIds = new Set(
    state.groups.filter((group) => group.adminUid === adminUid).map((group) => group.id),
  );
  const firstOwnedGroupId = state.groups.find((group) => ownedGroupIds.has(group.id))?.id ?? null;

  return {
    version: 1,
    activeGroupId:
      state.activeGroupId && ownedGroupIds.has(state.activeGroupId)
        ? state.activeGroupId
        : firstOwnedGroupId,
    groups: state.groups.filter((group) => ownedGroupIds.has(group.id)),
    members: entitiesForGroups(state.members, ownedGroupIds),
    categories: entitiesForGroups(state.categories, ownedGroupIds),
    expenses: entitiesForGroups(state.expenses, ownedGroupIds),
    settlements: entitiesForGroups(state.settlements, ownedGroupIds),
  };
}

/**
 * Prepares local data from an account's own localStorage namespace for a
 * signed-in admin: keeps groups owned by `adminUid` and legacy groups created
 * before real UIDs were stamped (`local-admin` / missing), stamps those legacy
 * groups with `adminUid`, and drops every group owned by another UID.
 */
export function prepareOwnedLocalState(
  state: HissaStoreState,
  adminUid: string,
): HissaStoreState {
  const eligibleGroupIds = new Set(
    state.groups
      .filter(
        (group) =>
          group.adminUid === adminUid || group.adminUid === 'local-admin' || !group.adminUid,
      )
      .map((group) => group.id),
  );
  const groups = state.groups
    .filter((group) => eligibleGroupIds.has(group.id))
    .map((group) => (group.adminUid === adminUid ? group : { ...group, adminUid }));
  const firstGroupId = groups[0]?.id ?? null;

  return {
    version: 1,
    activeGroupId:
      state.activeGroupId && eligibleGroupIds.has(state.activeGroupId)
        ? state.activeGroupId
        : firstGroupId,
    groups,
    members: entitiesForGroups(state.members, eligibleGroupIds),
    categories: entitiesForGroups(state.categories, eligibleGroupIds),
    expenses: entitiesForGroups(state.expenses, eligibleGroupIds),
    settlements: entitiesForGroups(state.settlements, eligibleGroupIds),
  };
}

export function isGroupOwnedByAdmin(
  state: HissaStoreState,
  groupId: string,
  adminUid: string,
): boolean {
  return state.groups.some((group) => group.id === groupId && group.adminUid === adminUid);
}
