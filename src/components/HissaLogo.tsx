import styles from './HissaLogo.module.css';

export function HissaLogo() {
  return (
    <div className={styles.brand} aria-label="hissa">
      <span className={styles.mark} aria-hidden="true">
        <span className={styles.letter}>H</span>
      </span>
      <span className={styles.wordmark}>hissa</span>
      <span className={styles.dot} aria-hidden="true" />
    </div>
  );
}
