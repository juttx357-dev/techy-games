import { CornerDownLeft, Delete } from 'lucide-react';
import styles from './Keyboard.module.css';

interface KeyboardProps {
  disabled: boolean;
  onLetter: (letter: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
}

const ROWS: string[][] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

export default function Keyboard({ disabled, onLetter, onBackspace, onEnter }: KeyboardProps) {
  return (
    <div className={styles.keyboard} role="group" aria-label="On-screen keyboard">
      {ROWS.map((row, rowIndex) => (
        <div key={rowIndex} className={styles.row}>
          {rowIndex === 2 ? (
            <button type="button" className={`${styles.key} ${styles.wide}`} onClick={onBackspace} disabled={disabled} aria-label="Backspace">
              <Delete strokeWidth={1.75} size={18} aria-hidden="true" />
            </button>
          ) : null}
          {row.map((letter) => (
            <button
              key={letter}
              type="button"
              className={styles.key}
              onClick={() => onLetter(letter)}
              disabled={disabled}
              aria-label={`Letter ${letter}`}
            >
              {letter}
            </button>
          ))}
          {rowIndex === 2 ? (
            <button type="button" className={`${styles.key} ${styles.wide} ${styles.enter}`} onClick={onEnter} disabled={disabled} aria-label="Submit rung">
              <CornerDownLeft strokeWidth={1.75} size={18} aria-hidden="true" />
              <span>Enter</span>
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
