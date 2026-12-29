import { calcDisplayPerPersonPaise, splitPaiseParts } from '../domain';
import type { Paise } from '../models';
import styles from './SummaryCard.module.css';

interface SummaryCardProps {
  totalSpendPaise: Paise;
  peopleCount: number;
  onChangePeople?: () => void;
}

export function SummaryCard({
  totalSpendPaise,
  peopleCount,
  onChangePeople,
}: SummaryCardProps) {
  const perPersonPaise = calcDisplayPerPersonPaise(totalSpendPaise, peopleCount);
  const totalParts = splitPaiseParts(totalSpendPaise);
  const perPersonParts = splitPaiseParts(perPersonPaise);

  return (
    <section className={styles.card} aria-label="Trip spend summary">
      <div className={styles.metrics}>
        <div className={styles.metricLeft}>
          <span className={styles.label}>TOTAL SPEND</span>
          <p className={styles.totalAmount}>
            <span>
              {totalParts.sign}₹{totalParts.rupees}
            </span>
            <span className={styles.paise}>.{totalParts.paise}</span>
          </p>
        </div>

        <div className={styles.metricRight}>
          <span className={styles.label}>PER PERSON</span>
          <p className={styles.perPersonAmount}>
            <span>
              {perPersonParts.sign}₹{perPersonParts.rupees}
            </span>
            <span className={styles.perPersonPaise}>.{perPersonParts.paise}</span>
          </p>
        </div>
      </div>

      <div className={styles.divider} />

      <div className={styles.footer}>
        <span className={styles.meta}>
          Split equally &bull; {peopleCount} {peopleCount === 1 ? 'person' : 'people'}
        </span>
        <button type="button" className={styles.changeLink} onClick={onChangePeople}>
          Change People
        </button>
      </div>
    </section>
  );
}
