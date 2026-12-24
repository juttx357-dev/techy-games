import type { DrillPiece } from '../engine/trainerMoves';
import Piece from './Piece';
import styles from './CapturedTray.module.css';

interface CapturedTrayProps {
  /** Pieces captured BY this player (rendered in the victim's colour). */
  captured: DrillPiece[];
  /** Positive when this player is ahead on material, e.g. +3. */
  materialDelta: number;
  label: string;
}

const ORDER: Record<string, number> = { p: 0, n: 1, b: 2, r: 3, q: 4, k: 5 };

export default function CapturedTray({ captured, materialDelta, label }: CapturedTrayProps) {
  const sorted = [...captured].sort(
    (a, b) => (ORDER[a.type] ?? 0) - (ORDER[b.type] ?? 0),
  );
  return (
    <div className={styles.tray} aria-label={label}>
      <span className={styles.pieces} aria-hidden="true">
        {sorted.length === 0 ? (
          <span className={styles.placeholder}>—</span>
        ) : (
          sorted.map((piece, i) => (
            <span key={`${piece.color}${piece.type}-${i}`} className={styles.mini}>
              <Piece piece={piece} />
            </span>
          ))
        )}
      </span>
      {materialDelta > 0 ? (
        <span className={`${styles.delta} nums`} aria-label={`ahead by ${materialDelta} points`}>
          +{materialDelta}
        </span>
      ) : null}
    </div>
  );
}
