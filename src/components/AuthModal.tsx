import type { User } from 'firebase/auth';
import type { SyncStatus } from '../hooks/useHissaStore';
import { Modal } from './Modal';
import styles from './AuthModal.module.css';

interface AuthModalProps {
  isOpen: boolean;
  user: User | null;
  syncStatus?: SyncStatus;
  syncError?: string | null;
  onClose: () => void;
  onSignOut: () => Promise<void>;
  onRetrySync?: () => void;
}

export function AuthModal({
  isOpen,
  user,
  syncStatus = 'local',
  syncError = null,
  onClose,
  onSignOut,
  onRetrySync,
}: AuthModalProps) {
  return (
    <Modal isOpen={isOpen} title="Admin Account & Sync" onClose={onClose}>
      <div className={styles.container}>
        <div className={styles.signedInBox}>
          <p className={styles.signedInLabel}>SIGNED IN AS</p>
          <p className={styles.signedInValue}>
            {user?.displayName || user?.email || user?.phoneNumber || user?.uid || 'Admin'}
          </p>
          {user?.email && <p className={styles.signedInMeta}>{user.email}</p>}
          {user?.phoneNumber && <p className={styles.signedInMeta}>{user.phoneNumber}</p>}
          <p className={styles.syncMeta}>
            Cloud sync: <strong>{syncStatus}</strong>
          </p>
          {syncError && <p className={styles.error}>{syncError}</p>}
          {onRetrySync && (
            <button
              type="button"
              className={styles.retryButton}
              onClick={onRetrySync}
              disabled={syncStatus === 'syncing'}
            >
              {syncStatus === 'syncing' ? 'Syncing…' : 'Retry Sync'}
            </button>
          )}
          <button type="button" className={styles.dangerButton} onClick={() => void onSignOut()}>
            Sign Out / Switch Account
          </button>
          <p className={styles.signedInMeta}>
            Signing out returns to the Login Page so you can use a different Google account.
          </p>
        </div>
      </div>
    </Modal>
  );
}
