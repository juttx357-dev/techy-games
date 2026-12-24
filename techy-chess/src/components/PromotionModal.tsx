import { useEffect } from 'react';
import type { Color, PieceSymbol } from 'chess.js';
import Piece from './Piece';
import styles from './PromotionModal.module.css';

const CHOICES: Array<{ type: PieceSymbol; label: string }> = [
  { type: 'q', label: 'Queen' },
  { type: 'r', label: 'Rook' },
  { type: 'b', label: 'Bishop' },
  { type: 'n', label: 'Knight' },
];

interface PromotionModalProps {
  color: Color;
  onChoose: (piece: PieceSymbol) => void;
  onCancel: () => void;
}

export default function PromotionModal({ color, onChoose, onCancel }: PromotionModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className={styles.backdrop} onClick={onCancel}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Choose a promotion piece"
        onClick={(e) => e.stopPropagation()}
      >
        <p className={styles.title}>Promote to</p>
        <div className={styles.row}>
          {CHOICES.map((choice, idx) => (
            <button
              key={choice.type}
              type="button"
              className={styles.choice}
              aria-label={`Promote to ${choice.label.toLowerCase()}`}
              autoFocus={idx === 0}
              onClick={() => onChoose(choice.type)}
            >
              <span className={styles.pieceSize}>
                <Piece piece={{ type: choice.type, color }} />
              </span>
              <span className={styles.choiceLabel}>{choice.label}</span>
            </button>
          ))}
        </div>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
