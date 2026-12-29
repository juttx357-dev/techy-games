import { useEffect, useRef } from 'react';
import { Bomb, Flag } from 'lucide-react';
import type { Board as BoardModel } from '../engine/mines';
import styles from './Board.module.css';

interface BoardProps {
  board: BoardModel;
  locked: boolean;
  hintCell: [number, number] | null;
  onCellClick: (r: number, c: number) => void;
  onFlag: (r: number, c: number) => void;
}

const LONG_PRESS_MS = 350;
const MOVE_CANCEL_PX = 8;

interface PressState {
  timer: number | null;
  startX: number;
  startY: number;
  idx: number;
}

export default function Board({ board, locked, hintCell, onCellClick, onFlag }: BoardProps) {
  const pressRef = useRef<PressState | null>(null);
  const firedRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      if (pressRef.current?.timer !== null && pressRef.current?.timer !== undefined) {
        window.clearTimeout(pressRef.current.timer);
      }
      pressRef.current = null;
    };
  }, []);

  const clearPress = (): void => {
    if (pressRef.current?.timer !== null && pressRef.current?.timer !== undefined) {
      window.clearTimeout(pressRef.current.timer);
    }
    pressRef.current = null;
  };

  return (
    <div className={styles.viewport}>
      <div
        className={styles.grid}
        style={{ gridTemplateColumns: `repeat(${board.width}, var(--cell-size))` }}
        role="group"
        aria-label={`Minesweeper board, ${board.width} by ${board.height}`}
      >
        {board.cells.map((cell) => {
          const idx = cell.r * board.width + cell.c;
          const isHinted = hintCell !== null && hintCell[0] === cell.r && hintCell[1] === cell.c;
          const classes = [
            styles.cellBtn,
            cell.revealed ? styles.revealed : styles.hidden,
            cell.exploded ? styles.exploded : '',
            isHinted ? styles.hinted : '',
          ].filter(Boolean).join(' ');

          const label = cell.revealed
            ? cell.isMine
              ? cell.exploded ? `Exploded mine at row ${cell.r + 1}, column ${cell.c + 1}` : `Mine at row ${cell.r + 1}, column ${cell.c + 1}`
              : cell.adjacent > 0
                ? `Row ${cell.r + 1}, column ${cell.c + 1}, ${cell.adjacent}`
                : `Row ${cell.r + 1}, column ${cell.c + 1}, empty`
            : cell.flagged
              ? `Flagged row ${cell.r + 1}, column ${cell.c + 1}`
              : `Hidden row ${cell.r + 1}, column ${cell.c + 1}`;

          return (
            <button
              key={idx}
              type="button"
              className={classes}
              disabled={locked}
              aria-label={label}
              onClick={() => {
                if (firedRef.current) {
                  firedRef.current = false;
                  return;
                }
                onCellClick(cell.r, cell.c);
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                if (!locked) onFlag(cell.r, cell.c);
              }}
              onPointerDown={(event) => {
                if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
                firedRef.current = false;
                clearPress();
                const timer = window.setTimeout(() => {
                  firedRef.current = true;
                  pressRef.current = null;
                  if (!locked) onFlag(cell.r, cell.c);
                }, LONG_PRESS_MS);
                pressRef.current = { timer, startX: event.clientX, startY: event.clientY, idx };
              }}
              onPointerMove={(event) => {
                const press = pressRef.current;
                if (!press || press.idx !== idx) return;
                const dx = event.clientX - press.startX;
                const dy = event.clientY - press.startY;
                if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) clearPress();
              }}
              onPointerUp={() => clearPress()}
              onPointerCancel={() => clearPress()}
              onPointerLeave={() => clearPress()}
            >
              {cell.revealed && cell.isMine ? (
                <Bomb strokeWidth={1.75} size={19} className={styles.mineIcon} aria-hidden="true" />
              ) : cell.revealed && cell.adjacent > 0 ? (
                <span className={`${styles.number} ${styles[`num${cell.adjacent}`]} nums`} aria-hidden="true">
                  {cell.adjacent}
                </span>
              ) : !cell.revealed && cell.flagged ? (
                <Flag
                  strokeWidth={1.75}
                  size={17}
                  className={`${styles.flagIcon} ${cell.wrongFlag ? styles.wrongFlagIcon : ''}`}
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
