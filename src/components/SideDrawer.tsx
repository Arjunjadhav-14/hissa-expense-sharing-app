import { formatInr } from '../domain';
import type { SyncStatus } from '../hooks/useHissaStore';
import type { ThemeMode } from '../hooks/useTheme';
import type { Group, Paise } from '../models';
import { HissaLogo } from './HissaLogo';
import styles from './SideDrawer.module.css';

export interface DrawerGroupSummary {
  group: Group;
  peopleCount: number;
  totalPaise: Paise;
}

interface SideDrawerProps {
  isOpen: boolean;
  groups: readonly DrawerGroupSummary[];
  activeGroupId: string | null;
  theme: ThemeMode;
  adminLabel?: string;
  onClose: () => void;
  onSelectGroup: (groupId: string) => void;
  onToggleTheme: () => void;
  onLogout?: () => void;
  syncStatus?: SyncStatus;
  onRetrySync?: () => void;
  onNewContri: () => void;
  onEditGroup: (groupId: string) => void;
  onDeleteGroup: (groupId: string) => void;
  onBackupRestore: () => void;
  onDeleteAllData: () => void;
}

export function SideDrawer({
  isOpen,
  groups,
  activeGroupId,
  theme,
  adminLabel = 'Hi Golu',
  onClose,
  onSelectGroup,
  onToggleTheme,
  onLogout,
  syncStatus = 'local',
  onRetrySync,
  onNewContri,
  onEditGroup,
  onDeleteGroup,
  onBackupRestore,
  onDeleteAllData,
}: SideDrawerProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Navigation menu">
      <button
        type="button"
        className={styles.backdrop}
        onClick={onClose}
        aria-label="Close menu"
      />

      <aside className={styles.drawer}>
        <div className={styles.header}>
          <HissaLogo />
          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Close menu"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className={styles.content}>
          <p className={styles.sectionLabel}>YOUR CONTRI GROUPS</p>

          <div className={styles.groupList}>
            {groups.map(({ group, peopleCount, totalPaise }) => {
              const isActive = group.id === activeGroupId;

              return (
                <div
                  key={group.id}
                  className={`${styles.groupCard} ${isActive ? styles.groupCardActive : ''}`}
                >
                  <button
                    type="button"
                    className={styles.groupSelect}
                    onClick={() => {
                      onSelectGroup(group.id);
                      onClose();
                    }}
                  >
                    <span className={styles.groupTitle}>{group.name}</span>
                    <span className={styles.groupMeta}>
                      {peopleCount} {peopleCount === 1 ? 'person' : 'people'} &bull;{' '}
                      {formatInr(totalPaise, { showDecimals: false })}
                    </span>
                  </button>

                  <div className={styles.groupActions}>
                    <button
                      type="button"
                      className={styles.smallAction}
                      onClick={() => onEditGroup(group.id)}
                      aria-label={`Edit ${group.name}`}
                    >
                      <span aria-hidden="true">✏️</span>
                    </button>
                    <button
                      type="button"
                      className={styles.smallAction}
                      onClick={() => onDeleteGroup(group.id)}
                      aria-label={`Delete ${group.name}`}
                    >
                      <span aria-hidden="true">🗑️</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            className={styles.newContriButton}
            onClick={() => {
              onClose();
              onNewContri();
            }}
          >
            + New Contri
          </button>
        </div>

        <footer className={styles.footer}>
          <div className={styles.greetingRow}>
            <p className={styles.greeting}>{adminLabel}</p>
          </div>
          {syncStatus === 'error' && onRetrySync && (
            <button type="button" className={styles.retrySyncButton} onClick={onRetrySync}>
              ⚠️ Cloud sync failed — Retry Sync
            </button>
          )}

          <button
            type="button"
            className={styles.themeButton}
            onClick={() => {
              onClose();
              onBackupRestore();
            }}
          >
            Backup &amp; Restore
          </button>

          <button
            type="button"
            className={styles.deleteAllButton}
            onClick={() => {
              onClose();
              onDeleteAllData();
            }}
          >
            Delete All Data
          </button>

          <p className={styles.appearanceLabel}>APPEARANCE</p>

          <button type="button" className={styles.themeButton} onClick={onToggleTheme}>
            {theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          </button>

          {onLogout && (
            <button
              type="button"
              className={styles.logoutButton}
              onClick={() => {
                onClose();
                void onLogout();
              }}
            >
              Logout
            </button>
          )}
        </footer>
      </aside>
    </div>
  );
}
