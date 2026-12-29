import { calcDisplayPerPersonPaise, formatInr } from '../domain';
import type { Paise } from '../models';
import styles from './ExpenseCategoryCard.module.css';

interface ExpenseCategoryCardProps {
  title: string;
  icon: string;
  accentColorVar: string;
  amountPaise: Paise;
  peopleCount: number;
  onOpen?: () => void;
  onEdit?: () => void;
  onQuickAdd?: () => void;
}

export function ExpenseCategoryCard({
  title,
  icon,
  accentColorVar,
  amountPaise,
  peopleCount,
  onOpen,
  onEdit,
  onQuickAdd,
}: ExpenseCategoryCardProps) {
  const perPersonPaise = calcDisplayPerPersonPaise(amountPaise, peopleCount);

  return (
    <article
      className={styles.card}
      style={{ '--card-accent': accentColorVar } as React.CSSProperties}
    >
      <span className={styles.accentBar} aria-hidden="true" />

      <button type="button" className={styles.mainTap} onClick={onOpen}>
        <div className={styles.iconTile} aria-hidden="true">
          <span className={styles.icon}>{icon}</span>
        </div>

        <div className={styles.info}>
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.subtitle}>{formatInr(perPersonPaise)}/person</p>
        </div>

        <span className={styles.amount}>{formatInr(amountPaise, { showDecimals: false })}</span>
      </button>

      <div className={styles.right}>
        <button
          type="button"
          className={styles.editButton}
          onClick={onEdit}
          aria-label={`Edit ${title}`}
        >
          <span aria-hidden="true">✏️</span>
        </button>
        <button
          type="button"
          className={styles.addButton}
          onClick={onQuickAdd}
          aria-label={`Add expense to ${title}`}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>
    </article>
  );
}
