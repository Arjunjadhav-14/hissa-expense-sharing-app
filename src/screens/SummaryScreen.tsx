import {
  calcDisplayPerPersonPaise,
  calculateMemberBalances,
  calculateSettlements,
  formatInr,
  type ExpenseCategory,
  type SettlementInput,
} from '../domain';
import type { ThemeMode } from '../hooks/useTheme';
import type { Expense, Group, Member, Settlement } from '../models';
import styles from './SummaryScreen.module.css';

interface SummaryScreenProps {
  group: Group;
  members: readonly Member[];
  categories: readonly ExpenseCategory[];
  expenses: readonly Expense[];
  settlements: readonly Settlement[];
  theme: ThemeMode;
  onBack: () => void;
  onToggleTheme: () => void;
  onRecordSettlement: (input: SettlementInput) => void;
  onDeleteSettlement: (settlementId: string) => void;
  onEditExpense: (expense: Expense) => void;
}

export function SummaryScreen({
  group,
  members,
  categories,
  expenses,
  settlements,
  theme,
  onBack,
  onToggleTheme,
  onRecordSettlement,
  onDeleteSettlement,
  onEditExpense,
}: SummaryScreenProps) {
  const memberNameById = new Map(members.map((m) => [m.id, m.name]));
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  const totalSpendPaise = expenses.reduce((sum, e) => sum + e.amountPaise, 0);
  const perPersonPaise = calcDisplayPerPersonPaise(totalSpendPaise, Math.max(members.length, 1));
  const balances = calculateMemberBalances(members, expenses, settlements);
  const suggestedTransfers = calculateSettlements(balances);

  const sortedExpenses = [...expenses].sort((a, b) => {
    if (b.date !== a.date) {
      return b.date.localeCompare(a.date);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  const sortedSettlements = [...settlements].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className={styles.page}>
      <div className={styles.frame}>
        <header className={styles.header}>
          <button
            type="button"
            className={styles.iconButton}
            onClick={onBack}
            aria-label="Back to trip"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>

          <div className={styles.titleBlock}>
            <p className={styles.tagline}>Summary &amp; Settlements</p>
            <h1 className={styles.groupName}>{group.name}</h1>
          </div>

          <button
            type="button"
            className={styles.iconButton}
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
        </header>

        <main className={styles.main}>
          <section className={styles.overviewCard} aria-label="Group overview">
            <div className={styles.overviewRow}>
              <div>
                <span className={styles.metricLabel}>TOTAL SPEND</span>
                <p className={styles.metricValue}>{formatInr(totalSpendPaise)}</p>
              </div>
              <div className={styles.rightAlign}>
                <span className={styles.metricLabel}>AVG / PERSON</span>
                <p className={styles.metricValueGreen}>{formatInr(perPersonPaise)}</p>
              </div>
            </div>
            <div className={styles.overviewMeta}>
              {members.length} {members.length === 1 ? 'person' : 'people'} &bull; {expenses.length}{' '}
              {expenses.length === 1 ? 'expense' : 'expenses'} &bull; {settlements.length}{' '}
              {settlements.length === 1 ? 'settlement' : 'settlements'}
            </div>
          </section>

          <section className={styles.section} aria-label="Who owes whom">
            <h2 className={styles.sectionTitle}>WHO OWES WHOM</h2>

            {suggestedTransfers.length === 0 ? (
              <div className={styles.settledBanner}>All settled up! No pending dues.</div>
            ) : (
              <div className={styles.cardList}>
                {suggestedTransfers.map((transfer) => {
                  const fromName = memberNameById.get(transfer.fromMemberId) ?? 'Unknown';
                  const toName = memberNameById.get(transfer.toMemberId) ?? 'Unknown';
                  return (
                    <div
                      key={`${transfer.fromMemberId}-${transfer.toMemberId}`}
                      className={styles.transferCard}
                    >
                      <div className={styles.transferInfo}>
                        <p className={styles.transferText}>
                          <strong>{fromName}</strong> pays <strong>{toName}</strong>
                        </p>
                        <span className={styles.transferAmount}>
                          {formatInr(transfer.amountPaise)}
                        </span>
                      </div>
                      <button
                        type="button"
                        className={styles.markPaidButton}
                        onClick={() =>
                          onRecordSettlement({
                            fromMemberId: transfer.fromMemberId,
                            toMemberId: transfer.toMemberId,
                            amountPaise: transfer.amountPaise,
                            date: new Date().toISOString().slice(0, 10),
                          })
                        }
                      >
                        Mark Paid
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className={styles.section} aria-label="Member balances">
            <h2 className={styles.sectionTitle}>MEMBER BALANCES</h2>
            <div className={styles.cardList}>
              {balances.map((balance) => {
                const name = memberNameById.get(balance.memberId) ?? 'Unknown';
                const statusClass =
                  balance.netBalancePaise > 0
                    ? styles.positive
                    : balance.netBalancePaise < 0
                      ? styles.negative
                      : styles.neutral;
                const statusLabel =
                  balance.netBalancePaise > 0
                    ? `Gets back ${formatInr(balance.netBalancePaise)}`
                    : balance.netBalancePaise < 0
                      ? `Owes ${formatInr(Math.abs(balance.netBalancePaise))}`
                      : 'Settled';

                return (
                  <div key={balance.memberId} className={styles.balanceCard}>
                    <div className={styles.balanceTop}>
                      <span className={styles.memberName}>{name}</span>
                      <span className={`${styles.balanceStatus} ${statusClass}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <div className={styles.balanceDetails}>
                      <span>Paid {formatInr(balance.paidPaise)}</span>
                      <span>Share {formatInr(balance.sharePaise)}</span>
                      {balance.settledOutPaise > 0 && (
                        <span>Settled out {formatInr(balance.settledOutPaise)}</span>
                      )}
                      {balance.settledInPaise > 0 && (
                        <span>Settled in {formatInr(balance.settledInPaise)}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {sortedSettlements.length > 0 && (
            <section className={styles.section} aria-label="Recorded settlements">
              <h2 className={styles.sectionTitle}>
                RECORDED SETTLEMENTS ({sortedSettlements.length})
              </h2>
              <div className={styles.cardList}>
                {sortedSettlements.map((settlement) => {
                  const fromName = memberNameById.get(settlement.fromMemberId) ?? 'Unknown';
                  const toName = memberNameById.get(settlement.toMemberId) ?? 'Unknown';
                  return (
                    <div key={settlement.id} className={styles.historyCard}>
                      <div className={styles.historyInfo}>
                        <span className={styles.historyTitle}>
                          {fromName} &rarr; {toName}
                        </span>
                        <span className={styles.historyMeta}>Paid on {settlement.date}</span>
                      </div>
                      <div className={styles.historyRight}>
                        <span className={styles.historyAmountPositive}>
                          {formatInr(settlement.amountPaise)}
                        </span>
                        <button
                          type="button"
                          className={styles.iconAction}
                          onClick={() => onDeleteSettlement(settlement.id)}
                          aria-label={`Undo settlement from ${fromName} to ${toName}`}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className={styles.section} aria-label="Expense history">
            <h2 className={styles.sectionTitle}>EXPENSE HISTORY ({sortedExpenses.length})</h2>
            {sortedExpenses.length === 0 ? (
              <p className={styles.emptyText}>No expenses recorded yet.</p>
            ) : (
              <div className={styles.cardList}>
                {sortedExpenses.map((expense) => {
                  const category = categoryById.get(expense.category);
                  const payerName = memberNameById.get(expense.payerId) ?? 'Unknown';
                  return (
                    <button
                      key={expense.id}
                      type="button"
                      className={styles.expenseRow}
                      onClick={() => onEditExpense(expense)}
                    >
                      <span className={styles.categoryIcon} aria-hidden="true">
                        {category?.icon ?? '📦'}
                      </span>
                      <div className={styles.historyInfo}>
                        <span className={styles.historyTitle}>{expense.title}</span>
                        <span className={styles.historyMeta}>
                          Paid by {payerName} &bull; {expense.participantIds.length} split &bull;{' '}
                          {expense.date}
                        </span>
                      </div>
                      <span className={styles.historyAmount}>
                        {formatInr(expense.amountPaise, { showDecimals: false })}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
