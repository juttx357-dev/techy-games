import { memo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { Color } from 'chess.js';
import type { DrillPiece } from '../engine/trainerMoves';
import type { BoardThemeId } from '../utils/storage';
import Piece, { pieceName } from './Piece';
import styles from './Board.module.css';

export interface LegalTarget {
  to: string;
  isCapture: boolean;
}

export interface LastMove {
  from: string;
  to: string;
}

interface BoardProps {
  pieces: Record<string, DrillPiece>;
  orientation: Color;
  theme: BoardThemeId;
  selected: string | null;
  legalTargets: LegalTarget[];
  lastMove: LastMove | null;
  checkSquare: string | null;
  highlightSquares?: string[];
  shakeSquare?: string | null;
  shakeNonce?: number;
  interactive?: boolean;
  canSelectSquare?: (square: string) => boolean;
  onSelectSquare?: (square: string) => void;
  onSquareTap?: (square: string) => void;
  onDropMove?: (from: string, to: string) => void;
  ariaLabel?: string;
}

interface DownInfo {
  square: string | null;
  startX: number;
  startY: number;
  candidate: string | null;
  moved: boolean;
}

interface Ghost {
  from: string;
  piece: DrillPiece;
  fx: number;
  fy: number;
}

function Board({
  pieces,
  orientation,
  theme,
  selected,
  legalTargets,
  lastMove,
  checkSquare,
  highlightSquares = [],
  shakeSquare = null,
  shakeNonce = 0,
  interactive = true,
  canSelectSquare,
  onSelectSquare,
  onSquareTap,
  onDropMove,
  ariaLabel = 'Chess board',
}: BoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const downRef = useRef<DownInfo | null>(null);
  const [ghost, setGhost] = useState<Ghost | null>(null);

  const legalByTo = new Map(legalTargets.map((t) => [t.to, t]));
  const highlightSet = new Set(highlightSquares);

  const squareAtDisplay = (displayRow: number, displayCol: number): string => {
    const rank = orientation === 'w' ? 8 - displayRow : displayRow + 1;
    const fileIdx = orientation === 'w' ? displayCol : 7 - displayCol;
    return `${String.fromCharCode(97 + fileIdx)}${rank}`;
  };

  const squareFromPoint = (clientX: number, clientY: number): string | null => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return squareAtDisplay(row, col);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!interactive || event.button !== 0) return;
    const square = squareFromPoint(event.clientX, event.clientY);
    const piece = square ? pieces[square] : undefined;
    const candidate = square && piece && canSelectSquare?.(square) ? square : null;
    if (candidate) onSelectSquare?.(candidate);
    downRef.current = {
      square,
      startX: event.clientX,
      startY: event.clientY,
      candidate,
      moved: false,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture is an enhancement for dragging */
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const down = downRef.current;
    const el = boardRef.current;
    if (!down?.candidate || !el) return;
    const moved = Math.hypot(event.clientX - down.startX, event.clientY - down.startY) > 8;
    down.moved = moved;
    if (!moved) return;
    const rect = el.getBoundingClientRect();
    const piece = pieces[down.candidate];
    if (!piece) return;
    setGhost({
      from: down.candidate,
      piece,
      fx: (event.clientX - rect.left) / rect.width,
      fy: (event.clientY - rect.top) / rect.height,
    });
  };

  const finishPointer = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean): void => {
    const down = downRef.current;
    downRef.current = null;
    setGhost(null);
    if (!down || cancelled || !interactive) return;
    const dropSquare = squareFromPoint(event.clientX, event.clientY) ?? down.square;
    if (down.candidate && down.moved) {
      if (dropSquare && dropSquare !== down.candidate) {
        onDropMove?.(down.candidate, dropSquare);
      }
      return;
    }
    if (!down.moved && !down.candidate && dropSquare) {
      onSquareTap?.(dropSquare);
    }
    // Tap on an own selectable piece: already selected on pointer-down (click-click step one).
  };

  const squares: string[] = [];
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) squares.push(squareAtDisplay(r, c));
  }

  // Arrow keys move focus square-to-square in display order (roving tabindex
  // keeps Tab stops to one entry point instead of 64).
  const handleBoardKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    const delta =
      event.key === 'ArrowRight' ? 1
      : event.key === 'ArrowLeft' ? -1
      : event.key === 'ArrowDown' ? 8
      : event.key === 'ArrowUp' ? -8
      : 0;
    if (delta === 0) return;
    const active = document.activeElement as HTMLElement | null;
    const currentSquare = active?.dataset?.square;
    const currentIdx = currentSquare ? squares.indexOf(currentSquare) : 0;
    const row = Math.floor(Math.max(0, currentIdx) / 8);
    const col = Math.max(0, currentIdx) % 8;
    const nextRow = Math.min(7, Math.max(0, row + Math.trunc(delta / 8)));
    const nextCol = Math.min(7, Math.max(0, col + (Math.abs(delta) === 1 ? delta : 0)));
    const targetSquare = squares[nextRow * 8 + nextCol];
    const target = boardRef.current?.querySelector<HTMLElement>(`[data-square="${targetSquare}"]`);
    if (target) {
      event.preventDefault();
      target.focus();
    }
  };

  return (
    <div
      ref={boardRef}
      className={styles.board}
      data-board-theme={theme}
      role="group"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, false)}
      onPointerCancel={(e) => finishPointer(e, true)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={handleBoardKeyDown}
    >
      {squares.map((square, idx) => {
        const displayRow = Math.floor(idx / 8);
        const displayCol = idx % 8;
        const fileIdx = square.charCodeAt(0) - 97;
        const rankZero = square.charCodeAt(1) - 49;
        const isLight = (fileIdx + rankZero) % 2 === 1;
        const piece = pieces[square];
        const legal = legalByTo.get(square);
        const isSelected = selected === square;
        const isLast = lastMove !== null && (lastMove.from === square || lastMove.to === square);
        const isCheck = checkSquare === square;
        const isHighlighted = highlightSet.has(square);
        const isShaking = shakeSquare === square;
        const label = piece ? `${square}, ${pieceName(piece)}` : `${square}, empty`;
        return (
          <button
            key={square}
            type="button"
            data-square={square}
            className={`${styles.square} ${isLight ? styles.light : styles.dark}`}
            aria-label={label}
            aria-pressed={isSelected || undefined}
            tabIndex={idx === 0 || isSelected ? 0 : -1}
            onClick={(e) => {
              // Keyboard activation (Enter/Space) arrives with detail === 0;
              // pointer taps are handled in the pointer handlers above.
              if (e.detail === 0) onSquareTap?.(square);
            }}
          >
            {isLast ? <span className={styles.lastMove} aria-hidden="true" /> : null}
            {isHighlighted ? <span className={styles.highlight} aria-hidden="true" /> : null}
            {isCheck ? <span className={styles.check} aria-hidden="true" /> : null}
            {isSelected ? <span className={styles.selectedRing} aria-hidden="true" /> : null}
            {piece ? (
              <span
                className={`${styles.pieceWrap} ${ghost?.from === square ? styles.dragOrigin : ''} ${isShaking ? styles.shake : ''}`}
                key={isShaking ? `shake-${shakeNonce}` : 'piece'}
              >
                <Piece piece={piece} />
              </span>
            ) : isShaking ? (
              <span className={styles.shake} key={`shake-${shakeNonce}`} aria-hidden="true" />
            ) : null}
            {legal && !piece ? <span className={styles.dot} aria-hidden="true" /> : null}
            {legal && piece ? <span className={styles.ring} aria-hidden="true" /> : null}
            {displayCol === 0 ? (
              <span className={`${styles.coord} ${styles.coordRank} ${isLight ? styles.coordOnLight : styles.coordOnDark}`} aria-hidden="true">
                {square[1]}
              </span>
            ) : null}
            {displayRow === 7 ? (
              <span className={`${styles.coord} ${styles.coordFile} ${isLight ? styles.coordOnLight : styles.coordOnDark}`} aria-hidden="true">
                {square[0]}
              </span>
            ) : null}
          </button>
        );
      })}
      {ghost ? (
        <span
          className={styles.ghost}
          style={{ left: `${ghost.fx * 100}%`, top: `${ghost.fy * 100}%` }}
          aria-hidden="true"
        >
          <Piece piece={ghost.piece} />
        </span>
      ) : null}
    </div>
  );
}

// Memoized so 5×/s clock ticks in GameView don't re-render all 64 squares.
export default memo(Board);
