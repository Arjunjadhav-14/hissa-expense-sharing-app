import { useState, type FormEvent } from 'react';
import type { Member } from '../models';
import { Modal } from './Modal';
import styles from './MembersModal.module.css';

interface MembersModalProps {
  isOpen: boolean;
  groupName: string;
  members: readonly Member[];
  canRemove: (memberId: string) => { allowed: boolean; reason?: string };
  onClose: () => void;
  onAddMember: (name: string) => void;
  onRenameMember: (memberId: string, newName: string) => void;
  onRemoveMember: (memberId: string) => void;
}

export function MembersModal({
  isOpen,
  groupName,
  members,
  canRemove,
  onClose,
  onAddMember,
  onRenameMember,
  onRemoveMember,
}: MembersModalProps) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setError('Enter a name to add a person.');
      return;
    }
    onAddMember(trimmed);
    setNewName('');
    setError(null);
  };

  const handleSaveRename = (memberId: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setError('Member name cannot be empty.');
      return;
    }
    onRenameMember(memberId, trimmed);
    setEditingId(null);
    setEditingName('');
    setError(null);
  };

  const handleRemove = (memberId: string) => {
    const check = canRemove(memberId);
    if (!check.allowed) {
      setError(check.reason ?? 'Cannot remove this member.');
      return;
    }
    onRemoveMember(memberId);
    setError(null);
  };

  return (
    <Modal isOpen={isOpen} title={`People — ${groupName}`} onClose={onClose}>
      <div className={styles.container}>
        <form className={styles.addRow} onSubmit={handleAdd}>
          <input
            type="text"
            className={styles.input}
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              setError(null);
            }}
            placeholder="Add person name..."
            aria-label="New member name"
          />
          <button type="submit" className={styles.addButton}>
            + Add
          </button>
        </form>

        {error && <p className={styles.error}>{error}</p>}

        <ul className={styles.list}>
          {members.map((member) => {
            const isEditing = editingId === member.id;
            const removeCheck = canRemove(member.id);

            return (
              <li key={member.id} className={styles.row}>
                {isEditing ? (
                  <div className={styles.editGroup}>
                    <input
                      type="text"
                      className={styles.input}
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="button"
                      className={styles.saveSmall}
                      onClick={() => handleSaveRename(member.id)}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      className={styles.iconAction}
                      onClick={() => {
                        setEditingId(null);
                        setError(null);
                      }}
                      aria-label="Cancel rename"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <>
                    <span className={styles.name}>{member.name}</span>
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.iconAction}
                        onClick={() => {
                          setEditingId(member.id);
                          setEditingName(member.name);
                          setError(null);
                        }}
                        aria-label={`Rename ${member.name}`}
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        className={`${styles.iconAction} ${!removeCheck.allowed ? styles.disabled : ''}`}
                        onClick={() => handleRemove(member.id)}
                        title={removeCheck.reason}
                        aria-label={`Remove ${member.name}`}
                      >
                        🗑️
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>

        <p className={styles.note}>
          Total: <strong>{members.length}</strong> {members.length === 1 ? 'person' : 'people'}
        </p>
      </div>
    </Modal>
  );
}
