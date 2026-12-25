import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import type { BoardSize, Direction, ThemeId, Tile } from '../engine/types';
import TileFace from './Tile';
import styles from './Board.module.css';

interface BoardProps {
  tiles: Tile[];
  size: BoardSize;
  theme: ThemeId;
  shakeNonce: number;
  onMove: (direction: Direction) => void;
  ariaLabel?: string;
}

const SWIPE_THRESHOLD_PX = 24;

export default function Board({ tiles, size, theme, shakeNonce, onMove, ariaLabel = '2048 board' }: BoardProps) {
  const downRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [layerSize, setLayerSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [gapPx, setGapPx] = useState(10);

  // Measure the tile layer (and its CSS gap, which shrinks on small phones)
  // so transforms can use exact pixel strides — percentages inside
  // translate() resolve against the tile itself, not the board.
  useEffect(() => {
    const el = layerRef.current;
    if (!el) return undefined;
    const measure = (w: number, h: number): void => {
      if (w > 0) setLayerSize({ w, h });
      const boardEl = boardRef.current;
      if (boardEl) {
        const gap = parseFloat(getComputedStyle(boardEl).getPropertyValue('--gap'));
        if (Number.isFinite(gap) && gap > 0) setGapPx(gap);
      }
    };
    // Measure synchronously on mount so tiles never flash at the origin.
    const rect = el.getBoundingClientRect();
    measure(rect.width, rect.height);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) measure(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const strideX = layerSize.w > 0 ? (layerSize.w - (size - 1) * gapPx) / size + gapPx : 0;
  const strideY = layerSize.h > 0 ? (layerSize.h - (size - 1) * gapPx) / size + gapPx : 0;

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    downRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* capture is an enhancement */
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const down = downRef.current;
    downRef.current = null;
    if (!down || down.pointerId !== event.pointerId) return;
    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD_PX) return;
    const direction: Direction =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    onMove(direction);
  };

  const cells = Array.from({ length: size * size }, (_, i) => i);

  const boardDescription = (() => {
    const visible = tiles
      .filter((t) => !t.removing)
      .sort((a, b) => a.row - b.row || a.col - b.col)
      .map((t) => `${t.value} at row ${t.row + 1}, column ${t.col + 1}`);
    return visible.length > 0 ? `Tiles: ${visible.join('; ')}` : 'Board is empty';
  })();

  return (
    <div
      ref={boardRef}
      className={styles.board}
      data-board-theme={theme}
      style={{ '--size': size } as CSSProperties}
      role="group"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        downRef.current = null;
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div key={shakeNonce} className={`${styles.shakeWrap} ${shakeNonce > 0 ? styles.shaking : ''}`}>
        <div className={styles.cells} aria-hidden="true">
          {cells.map((i) => (
            <div key={i} className={styles.cell} />
          ))}
        </div>
        <div className={styles.tilesLayer} ref={layerRef}>
          {tiles.map((tile) => (
            <div
              key={tile.id}
              className={styles.tileWrap}
              style={{
                transform: `translate3d(${tile.col * strideX}px, ${tile.row * strideY}px, 0)`,
                zIndex: tile.removing ? 1 : tile.justMerged ? 3 : 2,
              }}
            >
              <TileFace tile={tile} />
            </div>
          ))}
        </div>
      </div>
      <span className={styles.srOnly} role="status" aria-live="polite">
        {boardDescription}
      </span>
    </div>
  );
}
