import { useRef, useState, type ChangeEvent } from 'react';
import type { BackupImportMode, BackupImportResult } from '../domain';
import { Modal } from './Modal';
import styles from './BackupModal.module.css';

interface BackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExport: () => void;
  onImport: (file: File, mode: BackupImportMode) => Promise<BackupImportResult>;
}

export function BackupModal({ isOpen, onClose, onExport, onImport }: BackupModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<BackupImportMode>('merge');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const result = await onImport(file, mode);
      const imported = result.importedGroupIds.length;
      const skipped = result.skippedGroupIds.length;
      if (mode === 'replace') {
        setMessage(`Backup restored. ${imported} group${imported === 1 ? '' : 's'} loaded.`);
      } else {
        setMessage(
          `Merge complete. ${imported} group${imported === 1 ? '' : 's'} added${skipped ? `, ${skipped} skipped (already existed)` : ''}.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import backup.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title="Backup & Restore" onClose={onClose}>
      <div className={styles.content}>
        <p className={styles.text}>
          Export your hissa data as a JSON file, or restore it on this device/account.
        </p>

        <button type="button" className={styles.primaryButton} onClick={onExport}>
          Export JSON backup
        </button>

        <div className={styles.divider} />

        <p className={styles.label}>RESTORE FROM JSON</p>
        <div className={styles.modeRow} role="radiogroup" aria-label="Import mode">
          <label className={styles.modeOption}>
            <input
              type="radio"
              name="backup-mode"
              checked={mode === 'merge'}
              onChange={() => setMode('merge')}
            />
            <span>Merge (keep existing, add new groups)</span>
          </label>
          <label className={styles.modeOption}>
            <input
              type="radio"
              name="backup-mode"
              checked={mode === 'replace'}
              onChange={() => setMode('replace')}
            />
            <span>Replace (wipe current data, then import)</span>
          </label>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          className={styles.fileInput}
          onChange={handleFileChange}
        />
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {busy ? 'Importing…' : 'Choose backup file'}
        </button>

        {message && <p className={styles.message}>{message}</p>}
        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Modal>
  );
}
