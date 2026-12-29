import {
  collection,
  doc,
  getDocs,
  setDoc,
  writeBatch,
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore';
import type { ExpenseCategory, HissaStoreState } from '../domain';
import { filterStateForAdmin } from '../domain/accountIsolation';
import type { Expense, Group, Member, Settlement } from '../models';
import { getFirebaseDb, isFirebaseConfigured } from './firebaseConfig';
import { withTimeout } from './cloudTimeout';
import {
  expenseDocPath,
  expensesCollectionPath,
  groupDocPath,
  groupsCollectionPath,
  memberDocPath,
  membersCollectionPath,
  settlementDocPath,
  settlementsCollectionPath,
  userDocPath,
} from './firestorePaths';

interface RemoteGroupDoc extends Group {
  categories?: ExpenseCategory[];
}

type BatchOp =
  | { type: 'set'; ref: DocumentReference; data: Record<string, unknown> }
  | { type: 'delete'; ref: DocumentReference };

const MAX_BATCH_OPS = 400;

/**
 * Strips top-level keys whose value is `undefined` because Cloud Firestore
 * rejects `undefined` field values by default (e.g. optional `settlement.note`).
 */
export function stripUndefinedFields<T extends object>(record: T): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

/**
 * Splits an array of operations into chunks safe for Firestore's 500-op batch limit.
 */
export function chunkOperations<T>(items: readonly T[], chunkSize = MAX_BATCH_OPS): T[][] {
  if (chunkSize <= 0) {
    throw new RangeError('chunkSize must be a positive integer.');
  }
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

async function commitBatchOps(db: Firestore, ops: readonly BatchOp[]): Promise<void> {
  if (ops.length === 0) {
    return;
  }
  for (const chunk of chunkOperations(ops, MAX_BATCH_OPS)) {
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.type === 'set') {
        batch.set(op.ref, op.data);
      } else {
        batch.delete(op.ref);
      }
    }
    await batch.commit();
  }
}

async function readAdminStateFromFirestore(adminUid: string): Promise<HissaStoreState | null> {
  const db = getFirebaseDb();
  const groupSnap = await getDocs(collection(db, groupsCollectionPath(adminUid)));
  if (groupSnap.empty) {
    return null;
  }

  const groups: Group[] = [];
  const members: Member[] = [];
  const categories: ExpenseCategory[] = [];
  const expenses: Expense[] = [];
  const settlements: Settlement[] = [];

  for (const groupDoc of groupSnap.docs) {
    const data = groupDoc.data() as RemoteGroupDoc;
    const { categories: groupCategories = [], ...groupFields } = data;
    groups.push({ ...groupFields, id: groupDoc.id });
    categories.push(...groupCategories);

    const [memberSnap, expenseSnap, settlementSnap] = await Promise.all([
      getDocs(collection(db, membersCollectionPath(adminUid, groupDoc.id))),
      getDocs(collection(db, expensesCollectionPath(adminUid, groupDoc.id))),
      getDocs(collection(db, settlementsCollectionPath(adminUid, groupDoc.id))),
    ]);

    memberSnap.forEach((d) => members.push({ ...(d.data() as Member), id: d.id }));
    expenseSnap.forEach((d) => expenses.push({ ...(d.data() as Expense), id: d.id }));
    settlementSnap.forEach((d) => settlements.push({ ...(d.data() as Settlement), id: d.id }));
  }

  return filterStateForAdmin(
    {
      version: 1,
      activeGroupId: groups[0]?.id ?? null,
      groups,
      members,
      categories,
      expenses,
      settlements,
    },
    adminUid,
  );
}

export function loadAdminStateFromFirestore(adminUid: string): Promise<HissaStoreState | null> {
  if (!isFirebaseConfigured()) {
    return Promise.resolve(null);
  }
  return withTimeout(readAdminStateFromFirestore(adminUid), 'Loading cloud data', 20_000);
}

export function saveAdminProfile(
  adminUid: string,
  profile: { displayName?: string | null; email?: string | null; phoneNumber?: string | null },
): Promise<void> {
  if (!isFirebaseConfigured()) {
    return Promise.resolve();
  }
  return withTimeout(
    setDoc(
      doc(getFirebaseDb(), userDocPath(adminUid)),
      {
        displayName: profile.displayName ?? null,
        email: profile.email ?? null,
        phoneNumber: profile.phoneNumber ?? null,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    ),
    'Saving admin profile',
  );
}

async function writeGroupToFirestore(
  adminUid: string,
  group: Group,
  members: readonly Member[],
  categories: readonly ExpenseCategory[],
  expenses: readonly Expense[],
  settlements: readonly Settlement[],
): Promise<void> {
  const db = getFirebaseDb();
  const [existingMembers, existingExpenses, existingSettlements] = await Promise.all([
    getDocs(collection(db, membersCollectionPath(adminUid, group.id))),
    getDocs(collection(db, expensesCollectionPath(adminUid, group.id))),
    getDocs(collection(db, settlementsCollectionPath(adminUid, group.id))),
  ]);

  const ops: BatchOp[] = [];

  ops.push({
    type: 'set',
    ref: doc(db, groupDocPath(adminUid, group.id)),
    data: {
      ...stripUndefinedFields(group),
      adminUid,
      categories: categories.map((category) => stripUndefinedFields(category)),
    },
  });

  const activeMemberIds = new Set(members.map((m) => m.id));
  for (const member of members) {
    ops.push({
      type: 'set',
      ref: doc(db, memberDocPath(adminUid, group.id, member.id)),
      data: stripUndefinedFields(member),
    });
  }
  for (const docSnap of existingMembers.docs) {
    if (!activeMemberIds.has(docSnap.id)) {
      ops.push({ type: 'delete', ref: docSnap.ref });
    }
  }

  const activeExpenseIds = new Set(expenses.map((e) => e.id));
  for (const expense of expenses) {
    ops.push({
      type: 'set',
      ref: doc(db, expenseDocPath(adminUid, group.id, expense.id)),
      data: stripUndefinedFields(expense),
    });
  }
  for (const docSnap of existingExpenses.docs) {
    if (!activeExpenseIds.has(docSnap.id)) {
      ops.push({ type: 'delete', ref: docSnap.ref });
    }
  }

  const activeSettlementIds = new Set(settlements.map((s) => s.id));
  for (const settlement of settlements) {
    ops.push({
      type: 'set',
      ref: doc(db, settlementDocPath(adminUid, group.id, settlement.id)),
      data: stripUndefinedFields(settlement),
    });
  }
  for (const docSnap of existingSettlements.docs) {
    if (!activeSettlementIds.has(docSnap.id)) {
      ops.push({ type: 'delete', ref: docSnap.ref });
    }
  }

  await commitBatchOps(db, ops);
}

export function syncGroupToFirestore(
  adminUid: string,
  group: Group,
  members: readonly Member[],
  categories: readonly ExpenseCategory[],
  expenses: readonly Expense[],
  settlements: readonly Settlement[],
): Promise<void> {
  if (!isFirebaseConfigured()) {
    return Promise.resolve();
  }
  if (group.adminUid !== adminUid) {
    return Promise.reject(
      new Error('Refusing to sync a group that does not belong to the signed-in admin.'),
    );
  }
  return withTimeout(
    writeGroupToFirestore(adminUid, group, members, categories, expenses, settlements),
    `Syncing group ${group.id}`,
  );
}

/**
 * Deletes a group document along with all documents in its `members`,
 * `expenses`, and `settlements` subcollections to prevent orphaned data.
 */
async function removeGroupFromFirestore(adminUid: string, groupId: string): Promise<void> {
  const db = getFirebaseDb();
  const [memberSnap, expenseSnap, settlementSnap] = await Promise.all([
    getDocs(collection(db, membersCollectionPath(adminUid, groupId))),
    getDocs(collection(db, expensesCollectionPath(adminUid, groupId))),
    getDocs(collection(db, settlementsCollectionPath(adminUid, groupId))),
  ]);

  const ops: BatchOp[] = [];
  memberSnap.forEach((d) => ops.push({ type: 'delete', ref: d.ref }));
  expenseSnap.forEach((d) => ops.push({ type: 'delete', ref: d.ref }));
  settlementSnap.forEach((d) => ops.push({ type: 'delete', ref: d.ref }));
  ops.push({ type: 'delete', ref: doc(db, groupDocPath(adminUid, groupId)) });

  await commitBatchOps(db, ops);
}

export function deleteGroupFromFirestore(adminUid: string, groupId: string): Promise<void> {
  if (!isFirebaseConfigured()) {
    return Promise.resolve();
  }
  return withTimeout(removeGroupFromFirestore(adminUid, groupId), `Deleting group ${groupId}`);
}
