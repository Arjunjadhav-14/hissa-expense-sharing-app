import { useEffect, useState, type FormEvent } from 'react';
import type { CategoryInput, ExpenseCategory } from '../domain';
import { Modal } from './Modal';
import styles from './CategoryModal.module.css';

const ICON_OPTIONS = ['🏨', '☕', '🎬', '🚗', '🍽️', '🛍️', '⛽', '🏥', '🎮', '📦'];
const ACCENT_OPTIONS = [
  { label: 'Purple', value: 'var(--accent-hotel)' },
  { label: 'Yellow', value: 'var(--accent-breakfast)' },
  { label: 'Pink', value: 'var(--accent-movie)' },
  { label: 'Green', value: 'var(--accent-travel)' },
  { label: 'Orange', value: 'var(--accent-restaurant)' },
];

interface CategoryModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  category?: ExpenseCategory | null;
  canDelete?: boolean;
  deleteReason?: string;
  onClose: () => void;
  onSave: (input: CategoryInput) => void;
  onDelete?: (categoryId: string) => void;
}

export function CategoryModal({
  isOpen,
  mode,
  category,
  canDelete = false,
  deleteReason,
  onClose,
  onSave,
  onDelete,
}: CategoryModalProps) {
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState('📦');
  const [accentColorVar, setAccentColorVar] = useState('var(--accent-travel)');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTitle(mode === 'edit' && category ? category.title : '');
      setIcon(mode === 'edit' && category ? category.icon : '🛍️');
      setAccentColorVar(
        mode === 'edit' && category ? category.accentColorVar : 'var(--accent-travel)',
      );
      setError(null);
    }
  }, [isOpen, mode, category]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Please enter a category name.');
      return;
    }
    onSave({ title: trimmed, icon, accentColorVar });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      title={mode === 'create' ? 'Add Category' : 'Edit Category'}
      onClose={onClose}
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.field}>
          <span className={styles.label}>CATEGORY NAME</span>
          <input
            type="text"
            className={styles.input}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError(null);
            }}
            placeholder="e.g. Shopping"
            autoFocus
          />
        </label>

        <div className={styles.field}>
          <span className={styles.label}>ICON</span>
          <div className={styles.iconGrid}>
            {ICON_OPTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className={`${styles.iconOption} ${icon === emoji ? styles.selected : ''}`}
                onClick={() => setIcon(emoji)}
                aria-label={`Select icon ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>ACCENT COLOR</span>
          <div className={styles.colorRow}>
            {ACCENT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`${styles.colorSwatch} ${accentColorVar === option.value ? styles.colorSelected : ''}`}
                style={{ backgroundColor: option.value }}
                onClick={() => setAccentColorVar(option.value)}
                aria-label={option.label}
              />
            ))}
          </div>
        </div>

        {error && <p className={styles.error}>{error}</p>}

        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.submitButton}>
            {mode === 'create' ? 'Add Category' : 'Save Changes'}
          </button>
        </div>

        {mode === 'edit' && category && onDelete && (
          <div className={styles.deleteSection}>
            <button
              type="button"
              className={styles.deleteButton}
              disabled={!canDelete}
              onClick={() => {
                onDelete(category.id);
                onClose();
              }}
            >
              Delete Category
            </button>
            {!canDelete && deleteReason && <p className={styles.hint}>{deleteReason}</p>}
          </div>
        )}
      </form>
    </Modal>
  );
}
