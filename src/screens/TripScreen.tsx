import { useState } from 'react';
import { AuthModal } from '../components/AuthModal';
import { BackupModal } from '../components/BackupModal';
import { BottomBar } from '../components/BottomBar';
import { CategoryExpensesModal } from '../components/CategoryExpensesModal';
import { CategoryModal } from '../components/CategoryModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { ExpenseCategoryCard } from '../components/ExpenseCategoryCard';
import { ExpenseModal } from '../components/ExpenseModal';
import { GroupModal } from '../components/GroupModal';
import { MembersModal } from '../components/MembersModal';
import { SideDrawer } from '../components/SideDrawer';
import { SummaryCard } from '../components/SummaryCard';
import { TopBar } from '../components/TopBar';
import {
  canDeleteCategory,
  canRemoveMember,
  getCategoryTotalPaise,
  getGroupCategories,
  getGroupExpenses,
  getGroupMembers,
  getGroupSettlements,
  getGroupTotalPaise,
} from '../domain';
import type { useAuth } from '../hooks/useAuth';
import type { useHissaStore } from '../hooks/useHissaStore';
import type { ThemeMode } from '../hooks/useTheme';
import type { Expense } from '../models';
import { SummaryScreen } from './SummaryScreen';
import styles from './TripScreen.module.css';

interface TripScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  auth: ReturnType<typeof useAuth>;
  store: ReturnType<typeof useHissaStore>;
}

export function TripScreen({ theme, onToggleTheme, auth, store }: TripScreenProps) {
  const {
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
  } = store;

  const [showSummary, setShowSummary] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [groupModal, setGroupModal] = useState<{
    open: boolean;
    mode: 'create' | 'rename';
    targetGroupId?: string;
  }>({ open: false, mode: 'create' });
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [categoryModal, setCategoryModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    targetCategoryId?: string;
  }>({ open: false, mode: 'create' });
  const [expenseModal, setExpenseModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    categoryId?: string;
    expense?: Expense | null;
  }>({ open: false, mode: 'create' });
  const [viewingCategoryId, setViewingCategoryId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    kind: 'delete-group' | 'delete-all';
    targetGroupId?: string;
  }>({ open: false, kind: 'delete-all' });

  const activeGroup =
    state.groups.find((g) => g.id === state.activeGroupId) ?? state.groups[0] ?? null;

  const drawerGroups = state.groups.map((group) => ({
    group,
    peopleCount: getGroupMembers(state, group.id).length,
    totalPaise: getGroupTotalPaise(state, group.id),
  }));

  const activeMembers = activeGroup ? getGroupMembers(state, activeGroup.id) : [];
  const activeCategories = activeGroup ? getGroupCategories(state, activeGroup.id) : [];
  const activeExpenses = activeGroup ? getGroupExpenses(state, activeGroup.id) : [];
  const activeSettlements = activeGroup ? getGroupSettlements(state, activeGroup.id) : [];
  const totalSpendPaise = activeGroup ? getGroupTotalPaise(state, activeGroup.id) : 0;

  const groupBeingRenamed =
    groupModal.mode === 'rename' && groupModal.targetGroupId
      ? state.groups.find((g) => g.id === groupModal.targetGroupId)
      : null;

  const groupBeingDeleted =
    confirmState.kind === 'delete-group' && confirmState.targetGroupId
      ? state.groups.find((g) => g.id === confirmState.targetGroupId)
      : null;

  const editingCategory =
    categoryModal.mode === 'edit' && categoryModal.targetCategoryId
      ? activeCategories.find((c) => c.id === categoryModal.targetCategoryId) ?? null
      : null;

  const categoryDeleteCheck = editingCategory
    ? canDeleteCategory(state, editingCategory.id)
    : { allowed: false };

  const viewingCategory = viewingCategoryId
    ? activeCategories.find((c) => c.id === viewingCategoryId) ?? null
    : null;

  const viewingCategoryExpenses = viewingCategory
    ? activeExpenses.filter((e) => e.category === viewingCategory.id)
    : [];

  const expenseModalKey = `${expenseModal.mode}-${expenseModal.expense?.id ?? 'new'}-${expenseModal.categoryId ?? ''}`;
  const deleteAllMessage =
    auth.isConfigured && auth.user
      ? 'This will remove all groups, members, expenses, and settlements from this browser AND from your cloud account.'
      : 'This will remove all groups, members, expenses, and settlements stored in this browser.';

  const handleExportBackup = () => {
    const data = exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hissa-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File, mode: 'replace' | 'merge') => {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    return importBackup(parsed, mode);
  };

  if (showSummary && activeGroup) {
    return (
      <>
        <SummaryScreen
          group={activeGroup}
          members={activeMembers}
          categories={activeCategories}
          expenses={activeExpenses}
          settlements={activeSettlements}
          theme={theme}
          onBack={() => setShowSummary(false)}
          onToggleTheme={onToggleTheme}
          onRecordSettlement={(input) => addSettlement(activeGroup.id, input)}
          onDeleteSettlement={deleteSettlement}
          onEditExpense={(expense) => setExpenseModal({ open: true, mode: 'edit', expense })}
        />

        {expenseModal.open && (
          <ExpenseModal
            key={expenseModalKey}
            isOpen={expenseModal.open}
            mode={expenseModal.mode}
            categories={activeCategories}
            members={activeMembers}
            initialCategoryId={expenseModal.categoryId}
            expense={expenseModal.expense}
            onClose={() => setExpenseModal((prev) => ({ ...prev, open: false }))}
            onSave={(input) => {
              if (expenseModal.mode === 'create') {
                addExpense(activeGroup.id, input);
              } else if (expenseModal.expense) {
                updateExpense(expenseModal.expense.id, input);
              }
            }}
            onDelete={deleteExpense}
          />
        )}
      </>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.frame}>
        <TopBar
          groupName={activeGroup ? activeGroup.name : 'No Contri Yet'}
          theme={theme}
          onOpenDrawer={() => setDrawerOpen(true)}
          onToggleTheme={onToggleTheme}
          onEditGroupName={
            activeGroup
              ? () =>
                  setGroupModal({
                    open: true,
                    mode: 'rename',
                    targetGroupId: activeGroup.id,
                  })
              : undefined
          }
        />

        {activeGroup ? (
          <>
            <main className={styles.main}>
              <SummaryCard
                totalSpendPaise={totalSpendPaise}
                peopleCount={Math.max(activeMembers.length, 1)}
                onChangePeople={() => setMembersModalOpen(true)}
              />

              <section className={styles.section} aria-label="Expenses">
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    EXPENSES ({activeCategories.length})
                  </h2>
                  <button
                    type="button"
                    className={styles.addCategoryLink}
                    onClick={() => setCategoryModal({ open: true, mode: 'create' })}
                  >
                    + Add Category
                  </button>
                </div>

                <div className={styles.categoryList}>
                  {activeCategories.map((category) => (
                    <ExpenseCategoryCard
                      key={category.id}
                      title={category.title}
                      icon={category.icon}
                      accentColorVar={category.accentColorVar}
                      amountPaise={getCategoryTotalPaise(state, activeGroup.id, category.id)}
                      peopleCount={Math.max(activeMembers.length, 1)}
                      onOpen={() => setViewingCategoryId(category.id)}
                      onEdit={() =>
                        setCategoryModal({
                          open: true,
                          mode: 'edit',
                          targetCategoryId: category.id,
                        })
                      }
                      onQuickAdd={() =>
                        setExpenseModal({
                          open: true,
                          mode: 'create',
                          categoryId: category.id,
                        })
                      }
                    />
                  ))}
                </div>
              </section>
            </main>

            <BottomBar
              onViewSummary={() => setShowSummary(true)}
              onQuickAdd={() =>
                setExpenseModal({
                  open: true,
                  mode: 'create',
                  categoryId: activeCategories[0]?.id,
                })
              }
            />
          </>
        ) : (
          <main className={styles.emptyState}>
            <div className={styles.emptyCard}>
              <h2 className={styles.emptyTitle}>No contri groups yet</h2>
              <p className={styles.emptyText}>
                Create a group to start tracking shared expenses and settlements.
              </p>
              <button
                type="button"
                className={styles.emptyButton}
                onClick={() => setGroupModal({ open: true, mode: 'create' })}
              >
                + New Contri
              </button>
            </div>
          </main>
        )}
      </div>

      <SideDrawer
        isOpen={drawerOpen}
        groups={drawerGroups}
        activeGroupId={activeGroup?.id ?? null}
        theme={theme}
        adminLabel={
          auth.user?.displayName ? `Hi ${auth.user.displayName.split(' ')[0]}` : 'Hi Golu'
        }
        onClose={() => setDrawerOpen(false)}
        onSelectGroup={setActiveGroupId}
        onToggleTheme={onToggleTheme}
        onLogout={auth.signOut}
        syncStatus={syncStatus}
        onRetrySync={retrySync}
        onNewContri={() => setGroupModal({ open: true, mode: 'create' })}
        onEditGroup={(groupId) => {
          setDrawerOpen(false);
          setGroupModal({ open: true, mode: 'rename', targetGroupId: groupId });
        }}
        onDeleteGroup={(groupId) => {
          setDrawerOpen(false);
          setConfirmState({ open: true, kind: 'delete-group', targetGroupId: groupId });
        }}
        onBackupRestore={() => setBackupModalOpen(true)}
        onDeleteAllData={() => setConfirmState({ open: true, kind: 'delete-all' })}
      />

      <GroupModal
        isOpen={groupModal.open}
        mode={groupModal.mode}
        initialName={groupBeingRenamed?.name ?? ''}
        onClose={() => setGroupModal((prev) => ({ ...prev, open: false }))}
        onSubmit={(name, memberNames) => {
          if (groupModal.mode === 'create') {
            createGroup(name, memberNames);
          } else if (groupModal.targetGroupId) {
            renameGroup(groupModal.targetGroupId, name);
          }
        }}
      />

      {activeGroup && (
        <>
          <MembersModal
            isOpen={membersModalOpen}
            groupName={activeGroup.name}
            members={activeMembers}
            canRemove={(memberId) => canRemoveMember(state, memberId)}
            onClose={() => setMembersModalOpen(false)}
            onAddMember={(name) => addMember(activeGroup.id, name)}
            onRenameMember={renameMember}
            onRemoveMember={removeMember}
          />

          <CategoryModal
            isOpen={categoryModal.open}
            mode={categoryModal.mode}
            category={editingCategory}
            canDelete={categoryDeleteCheck.allowed}
            deleteReason={categoryDeleteCheck.reason}
            onClose={() => setCategoryModal((prev) => ({ ...prev, open: false }))}
            onSave={(input) => {
              if (categoryModal.mode === 'create') {
                addCategory(activeGroup.id, input);
              } else if (categoryModal.targetCategoryId) {
                updateCategory(categoryModal.targetCategoryId, input);
              }
            }}
            onDelete={deleteCategory}
          />

          <CategoryExpensesModal
            isOpen={viewingCategory !== null}
            category={viewingCategory}
            expenses={viewingCategoryExpenses}
            members={activeMembers}
            onClose={() => setViewingCategoryId(null)}
            onAddExpense={() => {
              const targetId = viewingCategory?.id;
              setViewingCategoryId(null);
              setExpenseModal({ open: true, mode: 'create', categoryId: targetId });
            }}
            onEditExpense={(expense) => {
              setViewingCategoryId(null);
              setExpenseModal({ open: true, mode: 'edit', expense });
            }}
            onDeleteExpense={deleteExpense}
          />

          {expenseModal.open && (
            <ExpenseModal
              key={expenseModalKey}
              isOpen={expenseModal.open}
              mode={expenseModal.mode}
              categories={activeCategories}
              members={activeMembers}
              initialCategoryId={expenseModal.categoryId}
              expense={expenseModal.expense}
              onClose={() => setExpenseModal((prev) => ({ ...prev, open: false }))}
              onSave={(input) => {
                if (expenseModal.mode === 'create') {
                  addExpense(activeGroup.id, input);
                } else if (expenseModal.expense) {
                  updateExpense(expenseModal.expense.id, input);
                }
              }}
              onDelete={deleteExpense}
            />
          )}
        </>
      )}

      <ConfirmModal
        isOpen={confirmState.open}
        title={
          confirmState.kind === 'delete-all'
            ? 'Delete All Data?'
            : `Delete "${groupBeingDeleted?.name ?? 'Group'}"?`
        }
        message={
          confirmState.kind === 'delete-all'
            ? deleteAllMessage
            : 'This will permanently delete this group and all of its members and expenses.'
        }
        confirmLabel={confirmState.kind === 'delete-all' ? 'Delete All' : 'Delete Group'}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
        onConfirm={() => {
          if (confirmState.kind === 'delete-all') {
            deleteAllData();
          } else if (confirmState.targetGroupId) {
            deleteGroup(confirmState.targetGroupId);
          }
        }}
      />

      <BackupModal
        isOpen={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        onExport={handleExportBackup}
        onImport={handleImportBackup}
      />

      <AuthModal
        isOpen={authModalOpen}
        user={auth.user}
        syncStatus={syncStatus}
        syncError={syncError}
        onClose={() => setAuthModalOpen(false)}
        onSignOut={auth.signOut}
        onRetrySync={retrySync}
      />
    </div>
  );
}
