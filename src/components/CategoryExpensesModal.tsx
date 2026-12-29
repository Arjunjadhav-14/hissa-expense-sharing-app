import { formatInr, type ExpenseCategory } from '../domain';
import type { Expense, Member } from '../models';
import { Modal } from './Modal';
import styles from './CategoryExpensesModal.module.css';

interface CategoryExpensesModalProps {
  isOpen: boolean;
  category: ExpenseCategory | null;
  expenses: readonly Expense[];
  members: readonly Member[];
  onClose: () => void;
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => void;
}

export function CategoryExpensesModal({
  isOpen,
  category,
  expenses,
  members,
  onClose,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
}: CategoryExpensesModalProps) {
  if (!category) {
    return null;
  }

  const memberNameById = new Map(members.map((m) => [m.id, m.name]));
  const totalPaise = expenses.reduce((sum, e) => sum + e.amountPaise, 0);

  return (
    <Modal isOpen={isOpen} title={`${category.icon} ${category.title}`} onClose={onClose}>
      <div className={styles.container}>
        <div className={styles.summaryRow}>
          <span className={styles.count}>
            {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
          </span>
          <strong className={styles.total}>{formatInr(totalPaise)}</strong>
        </div>

        {expenses.length === 0 ? (
          <p className={styles.empty}>No expenses recorded in this category yet.</p>
        ) : (
          <ul className={styles.list}>
            {expenses.map((expense) => {
              const payerName = memberNameById.get(expense.payerId) ?? 'Unknown';
              return (
                <li key={expense.id} className={styles.item}>
                  <div className={styles.info}>
                    <span className={styles.title}>{expense.title}</span>
                    <span className={styles.meta}>
                      Paid by {payerName} &bull; {expense.participantIds.length} split &bull;{' '}
                      {expense.date}
                    </span>
                  </div>
                  <div className={styles.right}>
                    <span className={styles.amount}>
                      {formatInr(expense.amountPaise, { showDecimals: false })}
                    </span>
                    <button
                      type="button"
                      className={styles.iconAction}
                      onClick={() => onEditExpense(expense)}
                      aria-label={`Edit ${expense.title}`}
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      className={styles.iconAction}
                      onClick={() => onDeleteExpense(expense.id)}
                      aria-label={`Delete ${expense.title}`}
                    >
                      🗑️
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <button type="button" className={styles.addButton} onClick={onAddExpense}>
          + Add Expense to {category.title}
        </button>
      </div>
    </Modal>
  );
}
