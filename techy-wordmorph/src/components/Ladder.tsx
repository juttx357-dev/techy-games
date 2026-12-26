import styles from './Ladder.module.css';

interface LadderProps {
  ladder: string[];
  tiles: string[];
  cursor: number;
  errorNonce: number;
  disabled: boolean;
  onTile: (index: number) => void;
}

function changedIndex(previous: string | undefined, word: string): number {
  if (!previous) return -1;
  for (let i = 0; i < 4; i += 1) {
    if (previous[i] !== word[i]) return i;
  }
  return -1;
}

export default function Ladder({ ladder, tiles, cursor, errorNonce, disabled, onTile }: LadderProps) {
  return (
    <div className={styles.ladder} aria-label="Word ladder">
      {ladder.map((word, rung) => {
        const changed = changedIndex(ladder[rung - 1], word);
        return (
          <div key={`${rung}-${word}`} className={styles.rung} aria-label={`Rung ${rung}: ${word}`}>
            <span className={styles.rungNumber} aria-hidden="true">{rung}</span>
            <div className={styles.tiles} aria-hidden="true">
              {word.split('').map((letter, i) => (
                <span key={i} className={`${styles.tile} ${i === changed ? styles.changed : ''}`}>
                  {letter}
                </span>
              ))}
            </div>
            <span className={styles.word} aria-hidden="true">{word}</span>
          </div>
        );
      })}

      {disabled ? null : (
        <div key={errorNonce} className={`${styles.inputRow} ${errorNonce > 0 ? styles.shake : ''}`} role="group" aria-label="Next rung input">
          <span className={styles.rungNumber} aria-hidden="true">{ladder.length}</span>
          <div className={styles.tiles}>
            {[0, 1, 2, 3].map((i) => {
              const letter = tiles[i] ?? '';
              return (
                <button
                  key={i}
                  type="button"
                  className={`${styles.inputTile} ${i === cursor ? styles.cursor : ''}`}
                  onClick={() => onTile(i)}
                  aria-label={letter ? `Letter ${letter} at position ${i + 1}` : `Empty position ${i + 1}`}
                  aria-current={i === cursor ? 'true' : undefined}
                >
                  {letter || <span className={styles.placeholder} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <span className={styles.hintText} aria-hidden="true">Type a letter</span>
        </div>
      )}
    </div>
  );
}
