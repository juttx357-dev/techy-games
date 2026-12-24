import { useEffect, useRef } from 'react';
import styles from './MoveHistory.module.css';

interface MoveHistoryProps {
  sans: string[];
}

export default function MoveHistory({ sans }: MoveHistoryProps) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [sans.length]);

  if (sans.length === 0) {
    return <p className={styles.empty}>No moves yet. White to play — tap a piece.</p>;
  }

  const pairs: Array<{ n: number; white: string; black?: string }> = [];
  for (let i = 0; i < sans.length; i += 2) {
    pairs.push({
      n: i / 2 + 1,
      white: sans[i] ?? '',
      black: sans[i + 1],
    });
  }

  return (
    <div className={styles.list} ref={listRef} role="log" aria-label="Move history">
      <ol className={styles.pairs}>
        {pairs.map((pair) => (
          <li key={pair.n} className={styles.row}>
            <span className={styles.number}>{pair.n}.</span>
            <span className={styles.san}>{pair.white}</span>
            <span className={styles.san}>{pair.black ?? ''}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
