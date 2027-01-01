import { ArrowUp, Check, Gem } from 'lucide-react';
import type { Grid, Tile } from '../engine/types';
import { isRotatable } from '../engine/rayTracer';
import type { Segment } from '../engine/rayTracer';
import BeamOverlay from './BeamOverlay';
import styles from './PrismBoard.module.css';

interface PrismBoardProps {
  grid: Grid;
  segments: Segment[];
  litTargets: Set<string>;
  hintCell: [number, number] | null;
  errorCell: [number, number] | null;
  errorNonce: number;
  solved: boolean;
  onTile: (r: number, c: number) => void;
}

function MirrorGlyph({ orientation, splitter }: { orientation: 0 | 1; splitter?: boolean }) {
  return (
    <span className={styles.mirrorSpin} style={{ transform: `rotate(${orientation * 90}deg)` }} aria-hidden="true">
      <svg viewBox="0 0 100 100" focusable="false">
        <line
          x1={18}
          y1={82}
          x2={82}
          y2={18}
          strokeWidth={splitter ? 6 : 8}
          strokeDasharray={splitter ? '14 10' : undefined}
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export default function PrismBoard({ grid, segments, litTargets, hintCell, errorCell, errorNonce, solved, onTile }: PrismBoardProps) {
  const height = grid.length;
  const width = height > 0 ? (grid[0] as Tile[]).length : 0;

  const renderTile = (tile: Tile, r: number, c: number) => {
    const key = `${r},${c}`;
    const isHinted = hintCell !== null && hintCell[0] === r && hintCell[1] === c;
    const isError = errorCell !== null && errorCell[0] === r && errorCell[1] === c;
    const rotatable = isRotatable(tile);
    const wrapClass = `${styles.tileWrap} ${isHinted ? styles.hinted : ''} ${isError ? styles.shake : ''}`;

    let label = `Empty cell row ${r + 1}, column ${c + 1}`;
    let kindClass = styles.tileBase;
    let content: React.ReactNode = null;

    if (tile.kind === 'mirror' || tile.kind === 'splitter') {
      kindClass = rotatable ? `${styles.tileBtn} ${styles.mirrorTile}` : `${styles.tileBase} ${styles.tileLocked}`;
      label = `${tile.kind === 'mirror' ? 'Mirror' : 'Splitter'} at row ${r + 1}, column ${c + 1}, orientation ${tile.orientation === 0 ? 'slash' : 'backslash'}${rotatable ? '. Activate to rotate.' : ', locked.'}`;
      content = (
        <>
          <MirrorGlyph orientation={tile.orientation} splitter={tile.kind === 'splitter'} />
          <span className={`${styles.pivotDot} ${rotatable ? styles.pivotFree : styles.pivotLocked}`} aria-hidden="true" />
        </>
      );
    } else if (tile.kind === 'emitter') {
      kindClass = `${styles.tileBase} ${styles[`emitter-${tile.color}`]}`;
      label = `Emitter at row ${r + 1}, column ${c + 1}, facing ${['north', 'east', 'south', 'west'][tile.dir]}, ${tile.color}`;
      content = (
        <span className={styles.emitterHousing} style={{ transform: `rotate(${tile.dir * 90}deg)` }} aria-hidden="true">
          <ArrowUp strokeWidth={1.75} aria-hidden="true" />
        </span>
      );
    } else if (tile.kind === 'target') {
      const lit = litTargets.has(key);
      kindClass = `${styles.tileBase} ${styles.targetTile} ${lit ? styles.targetLit : ''} ${lit ? styles[`target-${tile.color}`] : ''}`;
      label = `Target crystal row ${r + 1}, column ${c + 1}${tile.color !== 'any' ? `, ${tile.color}` : ''}${lit ? ', lit' : ''}`;
      content = (
        <>
          <Gem strokeWidth={1.75} className={styles.gemIcon} aria-hidden="true" />
          {lit ? (
            <span className={styles.litCheck} aria-hidden="true">
              <Check strokeWidth={2.5} aria-hidden="true" />
            </span>
          ) : null}
        </>
      );
    } else if (tile.kind === 'filter') {
      kindClass = `${styles.tileBase} ${styles[`filter-${tile.color}`]}`;
      label = `Filter at row ${r + 1}, column ${c + 1}, ${tile.color}`;
      content = <span className={styles.filterPane} aria-hidden="true" />;
    } else if (tile.kind === 'wall') {
      kindClass = styles.wallTile;
      label = `Wall at row ${r + 1}, column ${c + 1}`;
    }

    return (
      <button
        key={`${key}-${isError ? errorNonce : 0}`}
        type="button"
        className={`${wrapClass} ${kindClass}`}
        disabled={solved}
        tabIndex={rotatable ? 0 : -1}
        aria-label={label}
        onClick={() => onTile(r, c)}
      >
        {content}
      </button>
    );
  };

  return (
    <div className={styles.boardWrap}>
      <div className={styles.gridWrap}>
        <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${width}, 1fr)`, gridTemplateRows: `repeat(${height}, 1fr)` }} role="group" aria-label={`Prism board, ${width} by ${height}`}>
          {grid.map((row, r) => row.map((tile, c) => renderTile(tile, r, c)))}
        </div>
        <BeamOverlay segments={segments} width={width} height={height} />
        <p className="sr-only" role="status">
          Targets lit: {litTargets.size}
        </p>
      </div>
    </div>
  );
}
