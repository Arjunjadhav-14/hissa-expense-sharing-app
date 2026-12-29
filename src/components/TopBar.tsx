import type { ThemeMode } from '../hooks/useTheme';
import styles from './TopBar.module.css';

interface TopBarProps {
  groupName: string;
  theme: ThemeMode;
  onOpenDrawer: () => void;
  onToggleTheme: () => void;
  onEditGroupName?: () => void;
}

export function TopBar({
  groupName,
  theme,
  onOpenDrawer,
  onToggleTheme,
  onEditGroupName,
}: TopBarProps) {
  return (
    <header className={styles.header}>
      <button
        type="button"
        className={styles.iconButton}
        onClick={onOpenDrawer}
        aria-label="Open menu"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </svg>
      </button>

      <div className={styles.titleBlock}>
        <p className={styles.tagline}>Apna paisa apna hisab</p>
        <div className={styles.groupRow}>
          <h1 className={styles.groupName}>{groupName}</h1>
          <button
            type="button"
            className={styles.editButton}
            onClick={onEditGroupName}
            aria-label="Edit group name"
          >
            <span aria-hidden="true">✏️</span>
          </button>
        </div>
      </div>

      <button
        type="button"
        className={styles.iconButton}
        onClick={onToggleTheme}
        aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
      >
        {theme === 'light' ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="#f5c542" aria-hidden="true">
            <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.8 6.8 0 0 0 9.8 9.8Z" />
          </svg>
        ) : (
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="#f5c542"
            stroke="#f5c542"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
          </svg>
        )}
      </button>
    </header>
  );
}
