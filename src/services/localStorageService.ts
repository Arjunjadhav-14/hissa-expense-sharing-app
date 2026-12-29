import {
  accountStorageKey,
  createEmptyState,
  createSeedState,
  prepareOwnedLocalState,
  type HissaStoreState,
} from '../domain';

function isValidStoreState(value: unknown): value is HissaStoreState {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<HissaStoreState>;
  return (
    candidate.version === 1 &&
    (candidate.activeGroupId === null || typeof candidate.activeGroupId === 'string') &&
    Array.isArray(candidate.groups) &&
    Array.isArray(candidate.members) &&
    Array.isArray(candidate.categories) &&
    Array.isArray(candidate.expenses) &&
    Array.isArray(candidate.settlements)
  );
}

function emptyFallback(adminUid: string | null): HissaStoreState {
  // Anonymous/local mode keeps the seeded demo trip; authenticated accounts
  // never inherit seed data or another account's local groups.
  return adminUid ? createEmptyState() : createSeedState();
}

export function loadStoreState(adminUid: string | null = null): HissaStoreState {
  if (typeof window === 'undefined') {
    return emptyFallback(adminUid);
  }

  try {
    const raw = window.localStorage.getItem(accountStorageKey(adminUid));
    if (!raw) {
      return emptyFallback(adminUid);
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidStoreState(parsed)) {
      return emptyFallback(adminUid);
    }
    return adminUid ? prepareOwnedLocalState(parsed, adminUid) : parsed;
  } catch {
    return emptyFallback(adminUid);
  }
}

export function saveStoreState(state: HissaStoreState, adminUid: string | null = null): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const safeState = adminUid ? prepareOwnedLocalState(state, adminUid) : state;
    window.localStorage.setItem(accountStorageKey(adminUid), JSON.stringify(safeState));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
