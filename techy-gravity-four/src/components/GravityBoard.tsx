import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { GameState, Player } from '../engine/types';
import { COLS, ROWS, canPop, dropRow, isColumnFull } from '../engine/gravityFour';
import styles from './GravityBoard.module.css';

export interface LandedEvent {
  player: Player;
  depth: number;
  kind: 'drop' | 'pop';
}

interface GravityBoardProps {
  state: GameState;
  disabledAll: boolean;
  showGhost: boolean;
  onDrop: (col: number) => void;
  onPop: (col: number) => void;
  onLanded?: (event: LandedEvent) => void;
}

interface DropAnim {
  col: number;
  toRow: number;
  spans: number;
  duration: number;
  player: Player;
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export default function GravityBoard({ state, disabledAll, showGhost, onDrop, onPop, onLanded }: GravityBoardProps) {
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [focusCol, setFocusCol] = useState<number | null>(null);
  const [dropAnim, setDropAnim] = useState<DropAnim | null>(null);
  const timerRef = useRef<number | null>(null);
  const prevStateRef = useRef<GameState>(state);
  const landedRef = useRef(onLanded);
  landedRef.current = onLanded;

  const winningSet = useMemo(() => {
    const set = new Set<string>();
    state.winningLine?.forEach(([r, c]) => set.add(`${r},${c}`));
    return set;
  }, [state.winningLine]);

  useEffect(() => {
    const prev = prevStateRef.current;
    const last = state.lastMove;
    if (last && last !== prev.lastMove && state.grid !== prev.grid) {
      const mover: Player = state.nextTurn === 1 ? 2 : 1;
      if (last.kind === 'drop') {
        const row = dropRow(prev.grid, last.col);
        if (row >= 0 && !prefersReducedMotion()) {
          const spans = row;
          const duration = Math.min(120 + spans * 45, 380);
          setDropAnim({ col: last.col, toRow: row, spans, duration, player: mover });
          if (timerRef.current !== null) window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => {
            timerRef.current = null;
            setDropAnim(null);
            landedRef.current?.({ player: mover, depth: ROWS - 1 - row, kind: 'drop' });
          }, duration);
        } else {
          landedRef.current?.({ player: mover, depth: row >= 0 ? ROWS - 1 - row : 0, kind: 'drop' });
        }
      } else {
        landedRef.current?.({ player: mover, depth: 0, kind: 'pop' });
      }
    }
    prevStateRef.current = state;
  }, [state]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const ghostCol = showGhost && !disabledAll ? (hoverCol ?? focusCol) : null;
  const effectiveGhostCol = ghostCol !== null && !isColumnFull(state.grid, ghostCol) ? ghostCol : null;
  const lastPlayer: Player | null = state.lastMove ? (state.nextTurn === 1 ? 2 : 1) : null;

  return (
    <div className={styles.board}>
      <div className={styles.ghostRow} aria-hidden="true">
        {Array.from({ length: COLS }, (_, c) => {
          const active = effectiveGhostCol === c;
          return (
            <span key={c} className={styles.ghostSlot}>
              {active ? (
                <span className={`${styles.ghostDisc} ${state.nextTurn === 1 ? styles.ghostP1 : styles.ghostP2}`}>
                  {state.nextTurn === 2 ? <span className={styles.discRingMini} /> : null}
                </span>
              ) : null}
            </span>
          );
        })}
      </div>

      <div
        className={styles.frame}
        role="group"
        aria-label={`Gravity Four board, ${COLS} columns by ${ROWS} rows${state.mode === 'popout' ? ', Pop Out variant' : ''}`}
        onPointerLeave={() => setHoverCol(null)}
      >
        <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}>
          {state.grid.map((row, r) =>
            row.map((value, c) => {
              const isLast = state.lastMove?.kind === 'drop' && state.lastMove.col === c && r === dropRow(state.grid, c) + 1 && value === lastPlayer;
              const isWinning = winningSet.has(`${r},${c}`);
              const isAnimDisc = dropAnim !== null && dropAnim.col === c && dropAnim.toRow === r && dropAnim.player === value;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  className={styles.cellBtn}
                  disabled={disabledAll}
                  aria-label={`Column ${c + 1}, row ${r + 1}${value ? `, player ${value} disc` : ', empty'}`}
                  onClick={() => {
                    if (!disabledAll && state.winner === null && !isColumnFull(state.grid, c)) onDrop(c);
                  }}
                  onMouseEnter={() => setHoverCol(c)}
                  onFocus={() => setFocusCol(c)}
                  onBlur={() => setFocusCol(null)}
                >
                  <span className={styles.hole} aria-hidden="true" />
                  {value !== null ? (
                    <span
                      className={`${styles.disc} ${value === 1 ? styles.discP1 : styles.discP2} ${isLast ? styles.discLast : ''} ${isWinning ? styles.discWin : ''} ${isAnimDisc ? styles.discDropping : ''}`}
                      style={
                        isAnimDisc
                          ? ({ '--drop-from': `${dropAnim.spans}`, animationDuration: `${dropAnim.duration}ms` } as React.CSSProperties)
                          : undefined
                      }
                      aria-hidden="true"
                    >
                      <span className={styles.discSheen} />
                      {value === 2 ? <span className={styles.discRing} /> : null}
                    </span>
                  ) : null}
                </button>
              );
            }),
          )}
        </div>

        {state.mode === 'popout' ? (
          <div className={styles.chevronRow}>
            {Array.from({ length: COLS }, (_, c) => {
              const can = canPop(state, c) && !disabledAll;
              return (
                <button
                  key={c}
                  type="button"
                  className={`${styles.chevronBtn} ${can ? styles.chevronOn : ''}`}
                  disabled={!can}
                  tabIndex={can ? 0 : -1}
                  aria-label={`Pop column ${c + 1}`}
                  onClick={() => {
                    if (can) onPop(c);
                  }}
                >
                  <ChevronDown strokeWidth={1.75} size={16} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
