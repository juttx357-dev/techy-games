import type { Tile } from '../engine/types';
import styles from './Tile.module.css';

function valueClass(value: number): string {
  switch (value) {
    case 2: return styles.t2;
    case 4: return styles.t4;
    case 8: return styles.t8;
    case 16: return styles.t16;
    case 32: return styles.t32;
    case 64: return styles.t64;
    case 128: return styles.t128;
    case 256: return styles.t256;
    case 512: return styles.t512;
    case 1024: return styles.t1024;
    case 2048: return styles.t2048;
    default: return styles.tsuper;
  }
}

function digitClass(value: number): string {
  const digits = String(value).length;
  if (digits <= 2) return styles.d2;
  if (digits === 3) return styles.d3;
  return styles.d4;
}

export default function TileFace({ tile }: { tile: Tile }) {
  const stateClass = tile.removing
    ? styles.ghost
    : tile.justMerged
      ? styles.merged
      : tile.isNew
        ? styles.spawned
        : '';
  return (
    <div className={`${styles.face} ${valueClass(tile.value)} ${digitClass(tile.value)} ${stateClass}`} aria-hidden="true">
      <span className="nums">{tile.value}</span>
    </div>
  );
}
