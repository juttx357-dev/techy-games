import type { GameState, Player } from '../engine/types';
import styles from './ClassicBoard.module.css';

interface ClassicBoardProps {
  state: GameState;
  disabledAll: boolean;
  errorCell: number | null;
  errorNonce: number;
  onCell: (cell: number) => void;
}

function XMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path d="M6 6 L18 18 M18 6 L6 18" fill="none" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  );
}

function OMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="7" fill="none" strokeWidth="2.3" />
    </svg>
  );
}

export function Mark({ player, className }: { player: Player; className?: string }) {
  return player === 'X' ? <XMark className={className} /> : <OMark className={className} />;
}

export default function ClassicBoard({ state, disabledAll, errorCell, errorNonce, onCell }: ClassicBoardProps) {
  return (
    <div className={styles.board} role="group" aria-label="Tic-Tac-Toe board, three by three">
      {state.cells.map((value, cell) => {
        const isLast = state.lastMove?.cell === cell;
        const inWinningLine = state.winningLine?.includes(cell) ?? false;
        const classes = [
          styles.cellBtn,
          isLast ? styles.lastMove : '',
          inWinningLine ? styles.winCell : '',
          errorCell === cell ? styles.shake : '',
        ].filter(Boolean).join(' ');
        return (
          <button
            key={`${cell}-${errorCell === cell ? errorNonce : 0}`}
            type="button"
            className={classes}
            disabled={disabledAll}
            aria-disabled={value !== null}
            aria-label={`Cell ${cell + 1}${value ? `, ${value}` : ''}`}
            onClick={() => onCell(cell)}
          >
            {value === 'X' ? <XMark className={styles.markX} /> : value === 'O' ? <OMark className={styles.markO} /> : null}
          </button>
        );
      })}
    </div>
  );
}
