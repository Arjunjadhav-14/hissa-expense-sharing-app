import styles from './BottomBar.module.css';

interface BottomBarProps {
  onViewSummary?: () => void;
  onQuickAdd?: () => void;
}

export function BottomBar({ onViewSummary, onQuickAdd }: BottomBarProps) {
  return (
    <div className={styles.wrapper}>
      <div className={styles.bar}>
        <button type="button" className={styles.primaryButton} onClick={onViewSummary}>
          Contri Done — View Summary
        </button>

        <button
          type="button"
          className={styles.addFab}
          onClick={onQuickAdd}
          aria-label="Add expense"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>
    </div>
  );
}
