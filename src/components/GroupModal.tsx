import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import styles from './GroupModal.module.css';

interface GroupModalProps {
  isOpen: boolean;
  mode: 'create' | 'rename';
  initialName?: string;
  onClose: () => void;
  onSubmit: (name: string, memberNames?: string[]) => void;
}

export function GroupModal({
  isOpen,
  mode,
  initialName = '',
  onClose,
  onSubmit,
}: GroupModalProps) {
  const [name, setName] = useState(initialName);
  const [membersInput, setMembersInput] = useState('Golu, Rahul, Priya');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setMembersInput('Golu, Rahul, Priya');
      setError(null);
    }
  }, [isOpen, initialName]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a group name.');
      return;
    }

    if (mode === 'create') {
      const parsedMembers = membersInput
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      onSubmit(trimmed, parsedMembers.length > 0 ? parsedMembers : ['Golu']);
    } else {
      onSubmit(trimmed);
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      title={mode === 'create' ? 'New Contri Group' : 'Rename Group'}
      onClose={onClose}
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.field}>
          <span className={styles.label}>GROUP NAME</span>
          <input
            type="text"
            className={styles.input}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder="e.g. Goa trip"
            autoFocus
          />
        </label>

        {mode === 'create' && (
          <label className={styles.field}>
            <span className={styles.label}>MEMBERS (comma separated)</span>
            <input
              type="text"
              className={styles.input}
              value={membersInput}
              onChange={(e) => setMembersInput(e.target.value)}
              placeholder="Golu, Rahul, Priya"
            />
            <span className={styles.hint}>You can add or edit people anytime.</span>
          </label>
        )}

        {error && <p className={styles.error}>{error}</p>}

        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.submitButton}>
            {mode === 'create' ? 'Create Group' : 'Save Name'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
