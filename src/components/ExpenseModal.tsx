import { useMemo, useState, type FormEvent } from 'react';
import {
  formatInr,
  isExactSplitEqual,
  paiseToInputString,
  parseRupeesToPaise,
  splitExpenseEqually,
  type ExpenseCategory,
  type ExpenseInput,
  type SplitMode,
} from '../domain';
import type { Expense, Member, Paise } from '../models';
import { Modal } from './Modal';
import styles from './ExpenseModal.module.css';

interface ExpenseModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  categories: readonly ExpenseCategory[];
  members: readonly Member[];
  initialCategoryId?: string;
  expense?: Expense | null;
  onClose: () => void;
  onSave: (input: ExpenseInput) => void;
  onDelete?: (expenseId: string) => void;
}

function initialSplitMode(expense: Expense | null | undefined, mode: 'create' | 'edit'): SplitMode {
  if (mode !== 'edit' || !expense) {
    return 'equal';
  }
  return isExactSplitEqual(expense.amountPaise, expense.participantIds, expense.participants)
    ? 'equal'
    : 'exact';
}

function initialExactShares(expense: Expense | null | undefined): Record<string, string> {
  if (!expense) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const p of expense.participants) {
    result[p.memberId] = String(Math.round(p.sharePaise / 100));
  }
  return result;
}

export function ExpenseModal({
  isOpen,
  mode,
  categories,
  members,
  initialCategoryId,
  expense,
  onClose,
  onSave,
  onDelete,
}: ExpenseModalProps) {
  const [title, setTitle] = useState(() => (mode === 'edit' && expense ? expense.title : ''));
  const [amountText, setAmountText] = useState(() =>
    mode === 'edit' && expense ? paiseToInputString(expense.amountPaise) : '',
  );
  const [date, setDate] = useState(() =>
    mode === 'edit' && expense ? expense.date : new Date().toISOString().slice(0, 10),
  );
  const [categoryId, setCategoryId] = useState(() =>
    mode === 'edit' && expense
      ? expense.category
      : (initialCategoryId ?? categories[0]?.id ?? ''),
  );
  const [payerId, setPayerId] = useState(() =>
    mode === 'edit' && expense ? expense.payerId : (members[0]?.id ?? ''),
  );
  const [participantIds, setParticipantIds] = useState<string[]>(() =>
    mode === 'edit' && expense ? [...expense.participantIds] : members.map((m) => m.id),
  );
  const [splitMode, setSplitMode] = useState<SplitMode>(() => initialSplitMode(expense, mode));
  const [exactShareInputs, setExactShareInputs] = useState<Record<string, string>>(() =>
    initialExactShares(mode === 'edit' ? expense : null),
  );
  const [error, setError] = useState<string | null>(null);

  const amountPaiseValue = useMemo(() => {
    try {
      return amountText.trim() ? parseRupeesToPaise(amountText) : null;
    } catch {
      return null;
    }
  }, [amountText]);

  const equalPreview = useMemo(() => {
    if (splitMode !== 'equal' || participantIds.length === 0 || amountPaiseValue === null) {
      return null;
    }
    try {
      const shares = splitExpenseEqually(amountPaiseValue, participantIds);
      const first = shares[0]?.sharePaise ?? 0;
      const last = shares[shares.length - 1]?.sharePaise ?? 0;
      if (first === last) {
        return `Equal split: ${formatInr(first)} each (${shares.length} ${shares.length === 1 ? 'person' : 'people'})`;
      }
      return `Equal split: ${formatInr(last)}–${formatInr(first)} each (exact paise remainder allocated)`;
    } catch {
      return null;
    }
  }, [amountPaiseValue, participantIds, splitMode]);

  const exactSummary = useMemo(() => {
    if (splitMode !== 'exact') {
      return null;
    }
    let assigned = 0;
    let hasInvalid = false;
    for (const memberId of participantIds) {
      const raw = (exactShareInputs[memberId] ?? '').trim();
      if (!raw) {
        continue;
      }
      if (!/^\d+$/.test(raw)) {
        hasInvalid = true;
        continue;
      }
      assigned += Number.parseInt(raw, 10) * 100;
    }
    if (amountPaiseValue === null) {
      return { text: 'Enter a total amount to see the remaining balance.', tone: 'neutral' as const, hasInvalid };
    }
    const remaining = amountPaiseValue - assigned;
    if (remaining === 0 && !hasInvalid && participantIds.length > 0) {
      return { text: `Exact split: assigned ${formatInr(assigned, { showDecimals: false })} of ${formatInr(amountPaiseValue, { showDecimals: false })}.`, tone: 'ok' as const, hasInvalid };
    }
    const label = remaining > 0 ? 'Remaining' : 'Over by';
    return {
      text: `${label}: ${formatInr(Math.abs(remaining), { showDecimals: false })} (assigned ${formatInr(assigned, { showDecimals: false })} of ${formatInr(amountPaiseValue, { showDecimals: false })}).`,
      tone: 'warn' as const,
      hasInvalid,
    };
  }, [amountPaiseValue, exactShareInputs, participantIds, splitMode]);

  const syncExactSharesForEqual = (nextAmountPaise: Paise | null, nextParticipantIds: string[]) => {
    if (nextAmountPaise === null || nextParticipantIds.length === 0) {
      return;
    }
    if (nextAmountPaise % 100 !== 0) {
      return;
    }
    try {
      const totalRupees = nextAmountPaise / 100;
      const count = nextParticipantIds.length;
      const base = Math.floor(totalRupees / count);
      const remainder = totalRupees - base * count;
      const sorted = [...nextParticipantIds].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      setExactShareInputs((prev) => {
        const next = { ...prev };
        sorted.forEach((memberId, index) => {
          next[memberId] = String(base + (index < remainder ? 1 : 0));
        });
        return next;
      });
    } catch {
      // ignore preview sync errors
    }
  };

  const toggleParticipant = (memberId: string) => {
    setParticipantIds((prev) => {
      const isSelected = prev.includes(memberId);
      const next = isSelected ? prev.filter((id) => id !== memberId) : [...prev, memberId];
      return next;
    });
    setError(null);
  };

  const handleModeChange = (nextMode: SplitMode) => {
    if (nextMode === splitMode) {
      return;
    }
    if (nextMode === 'exact') {
      syncExactSharesForEqual(amountPaiseValue, participantIds);
    }
    setSplitMode(nextMode);
    setError(null);
  };

  const handleExactShareChange = (memberId: string, value: string) => {
    const cleaned = value.replace(/[^\d]/g, '');
    setExactShareInputs((prev) => ({ ...prev, [memberId]: cleaned }));
    setError(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Please enter an expense title.');
      return;
    }

    let amountPaise: number;
    try {
      amountPaise = parseRupeesToPaise(amountText);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid amount.');
      return;
    }

    if (!categoryId) {
      setError('Select a category.');
      return;
    }
    if (!payerId) {
      setError('Select who paid.');
      return;
    }
    if (participantIds.length === 0) {
      setError('Select at least one person sharing this expense.');
      return;
    }

    let exactSharesPaise: Record<string, Paise> | undefined;
    if (splitMode === 'exact') {
      if (amountPaise % 100 !== 0) {
        setError('For Exact ₹ split, enter the total amount in whole rupees (no paise).');
        return;
      }
      exactSharesPaise = {};
      for (const memberId of participantIds) {
        const raw = (exactShareInputs[memberId] ?? '').trim();
        if (!raw || !/^\d+$/.test(raw)) {
          setError('Enter a whole rupee amount for each selected person.');
          return;
        }
        const sharePaise = Number.parseInt(raw, 10) * 100;
        if (sharePaise <= 0) {
          setError('Each exact split amount must be greater than zero.');
          return;
        }
        exactSharesPaise[memberId] = sharePaise;
      }
      const total = Object.values(exactSharesPaise).reduce((sum, value) => sum + value, 0);
      if (total !== amountPaise) {
        const remaining = amountPaise - total;
        const label = remaining > 0 ? 'Remaining' : 'Over by';
        setError(`Exact split must add up to the total. ${label} ${formatInr(Math.abs(remaining), { showDecimals: false })}.`);
        return;
      }
    }

    onSave({
      title: trimmedTitle,
      categoryId,
      amountPaise,
      date,
      payerId,
      participantIds,
      splitMode,
      exactSharesPaise,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      title={mode === 'create' ? 'Add Expense' : 'Edit Expense'}
      onClose={onClose}
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.field}>
          <span className={styles.label}>DESCRIPTION</span>
          <input
            type="text"
            className={styles.input}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError(null);
            }}
            placeholder="e.g. Dinner at Leopold"
            autoFocus
          />
        </label>

        <div className={styles.row}>
          <label className={styles.field}>
            <span className={styles.label}>AMOUNT (₹)</span>
            <input
              type="text"
              inputMode="decimal"
              className={styles.input}
              value={amountText}
              onChange={(e) => {
                setAmountText(e.target.value);
                setError(null);
              }}
              placeholder="0.00"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>DATE</span>
            <input
              type="date"
              className={styles.input}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>

        <label className={styles.field}>
          <span className={styles.label}>CATEGORY</span>
          <select
            className={styles.select}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.icon} {cat.title}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>PAID BY</span>
          <select
            className={styles.select}
            value={payerId}
            onChange={(e) => setPayerId(e.target.value)}
          >
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </label>

        <div className={styles.field}>
          <div className={styles.splitHeader}>
            <span className={styles.label}>SPLIT</span>
            <div className={styles.modeToggle} role="radiogroup" aria-label="Split mode">
              <button
                type="button"
                role="radio"
                aria-checked={splitMode === 'equal'}
                className={`${styles.modeButton} ${splitMode === 'equal' ? styles.modeButtonActive : ''}`}
                onClick={() => handleModeChange('equal')}
              >
                Equal
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={splitMode === 'exact'}
                className={`${styles.modeButton} ${splitMode === 'exact' ? styles.modeButtonActive : ''}`}
                onClick={() => handleModeChange('exact')}
              >
                Exact ₹
              </button>
            </div>
          </div>

          <div className={styles.splitHeader}>
            <span className={styles.label}>
              {splitMode === 'equal'
                ? `SPLIT EQUALLY BETWEEN (${participantIds.length}/${members.length})`
                : `EXACT AMOUNTS FOR (${participantIds.length}/${members.length})`}
            </span>
            <div className={styles.splitLinks}>
              <button
                type="button"
                className={styles.textLink}
                onClick={() => {
                  const all = members.map((m) => m.id);
                  setParticipantIds(all);
                  if (splitMode === 'exact') {
                    syncExactSharesForEqual(amountPaiseValue, all);
                  }
                }}
              >
                All
              </button>
              <button
                type="button"
                className={styles.textLink}
                onClick={() => setParticipantIds([])}
              >
                Clear
              </button>
            </div>
          </div>

          {splitMode === 'equal' ? (
            <div className={styles.chipGrid}>
              {members.map((member) => {
                const checked = participantIds.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    className={`${styles.memberChip} ${checked ? styles.memberChipActive : ''}`}
                    onClick={() => toggleParticipant(member.id)}
                    aria-pressed={checked}
                  >
                    <span aria-hidden="true">{checked ? '✓' : '○'}</span>
                    <span>{member.name}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className={styles.exactList}>
              {members.map((member) => {
                const checked = participantIds.includes(member.id);
                return (
                  <div key={member.id} className={styles.exactRow}>
                    <button
                      type="button"
                      className={`${styles.memberChip} ${checked ? styles.memberChipActive : ''}`}
                      onClick={() => toggleParticipant(member.id)}
                      aria-pressed={checked}
                    >
                      <span aria-hidden="true">{checked ? '✓' : '○'}</span>
                      <span>{member.name}</span>
                    </button>
                    {checked && (
                      <div className={styles.exactInputWrap}>
                        <span className={styles.exactPrefix}>₹</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          className={styles.exactInput}
                          value={exactShareInputs[member.id] ?? ''}
                          onChange={(e) => handleExactShareChange(member.id, e.target.value)}
                          placeholder="0"
                          aria-label={`Exact amount for ${member.name}`}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {splitMode === 'equal' && equalPreview && <p className={styles.preview}>{equalPreview}</p>}
          {splitMode === 'exact' && exactSummary && (
            <p className={`${styles.preview} ${exactSummary.tone === 'warn' ? styles.previewWarn : ''} ${exactSummary.tone === 'ok' ? styles.previewOk : ''}`}>
              {exactSummary.text}
            </p>
          )}
        </div>

        {error && <p className={styles.error}>{error}</p>}

        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.submitButton}>
            {mode === 'create' ? 'Save Expense' : 'Update Expense'}
          </button>
        </div>

        {mode === 'edit' && expense && onDelete && (
          <button
            type="button"
            className={styles.deleteButton}
            onClick={() => {
              onDelete(expense.id);
              onClose();
            }}
          >
            Delete Expense
          </button>
        )}
      </form>
    </Modal>
  );
}
