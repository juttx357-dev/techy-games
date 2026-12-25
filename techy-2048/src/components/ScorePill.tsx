import styles from './ScorePill.module.css';

interface ScorePillProps {
  label: string;
  value: number;
  /** When > 0, a floating "+N" rises from the pill (keyed by move count). */
  popValue?: number;
  popNonce?: number;
}

export default function ScorePill({ label, value, popValue = 0, popNonce = 0 }: ScorePillProps) {
  return (
    <div className={styles.pill}>
      <span className={styles.label}>{label}</span>
      <span className={`${styles.value} nums`} aria-live="polite">
        {value}
      </span>
      {popValue > 0 ? (
        <span key={popNonce} className={`${styles.pop} nums`} aria-hidden="true">
          +{popValue}
        </span>
      ) : null}
    </div>
  );
}
