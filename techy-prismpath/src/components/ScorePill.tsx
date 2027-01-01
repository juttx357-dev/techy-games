import styles from './ScorePill.module.css';

interface ScorePillProps {
  label: string;
  value: string | number;
}

export default function ScorePill({ label, value }: ScorePillProps) {
  return (
    <div className={styles.pill}>
      <span className={styles.label}>{label}</span>
      <span className={`${styles.value} nums`}>
        {value}
      </span>
    </div>
  );
}
