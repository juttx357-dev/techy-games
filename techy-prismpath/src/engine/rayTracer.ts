import type { BeamColor, Dir, Grid, Tile } from './types';

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: BeamColor;
}

export interface TraceResult {
  segments: Segment[];
  litTargets: Set<string>;
  won: boolean;
}

export const MAX_SEGMENTS = 256;

const DELTAS: Array<[number, number]> = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];

const REFLECT_SLASH: Record<Dir, Dir> = { 0: 1, 1: 0, 2: 3, 3: 2 };
const REFLECT_BACKSLASH: Record<Dir, Dir> = { 0: 3, 1: 2, 2: 1, 3: 0 };

export function reflectDir(dir: Dir, orientation: 0 | 1): Dir {
  return orientation === 0 ? REFLECT_SLASH[dir] : REFLECT_BACKSLASH[dir];
}

interface Ray {
  r: number;
  c: number;
  dir: Dir;
  color: BeamColor;
  fromR: number;
  fromC: number;
}

export function trace(grid: Grid): TraceResult {
  const height = grid.length;
  const width = height > 0 ? (grid[0] as Tile[]).length : 0;
  if (height === 0 || width === 0 || grid.some((row) => row.length !== width)) {
    return { segments: [], litTargets: new Set<string>(), won: false };
  }
  const segments: Segment[] = [];
  const litTargets = new Set<string>();
  const visited = new Set<string>();
  const queue: Ray[] = [];

  const center = (r: number, c: number): [number, number] => [c + 0.5, r + 0.5];

  for (let r = 0; r < height; r += 1) {
    for (let c = 0; c < width; c += 1) {
      const tile = (grid[r] as Tile[])[c] as Tile;
      if (tile.kind === 'emitter') {
        queue.push({ r, c, dir: tile.dir, color: tile.color, fromR: r, fromC: c });
      }
    }
  }

  let head = 0;
  while (head < queue.length && segments.length < MAX_SEGMENTS) {
    const ray = queue[head] as Ray;
    head += 1;
    const key = `${ray.r},${ray.c},${ray.dir},${ray.color}`;
    if (visited.has(key)) continue;
    visited.add(key);

    const tile = (grid[ray.r] as Tile[])[ray.c] as Tile;
    const [cx, cy] = center(ray.r, ray.c);

    if (tile.kind === 'wall') {
      if (ray.fromR !== ray.r || ray.fromC !== ray.c) {
        const [fx, fy] = center(ray.fromR, ray.fromC);
        const stepC = Math.sign(ray.c - ray.fromC);
        const stepR = Math.sign(ray.r - ray.fromR);
        segments.push({ x1: fx, y1: fy, x2: cx - stepC * 0.5, y2: cy - stepR * 0.5, color: ray.color });
      }
      continue;
    }

    if (tile.kind === 'emitter' && (ray.fromR !== ray.r || ray.fromC !== ray.c)) {
      // A looping beam re-entering a source stops at its housing instead of passing through.
      const [fx, fy] = center(ray.fromR, ray.fromC);
      segments.push({ x1: fx, y1: fy, x2: cx, y2: cy, color: ray.color });
      continue;
    }

    if (tile.kind === 'target') {
      if (tile.color === 'any' || tile.color === ray.color) {
        litTargets.add(`${ray.r},${ray.c}`);
      }
    }

    interface Exit { dir: Dir; color: BeamColor }
    const exits: Exit[] = [];
    switch (tile.kind) {
      case 'mirror':
        exits.push({ dir: reflectDir(ray.dir, tile.orientation), color: ray.color });
        break;
      case 'splitter':
        exits.push({ dir: ray.dir, color: ray.color });
        exits.push({ dir: reflectDir(ray.dir, tile.orientation), color: ray.color });
        break;
      case 'filter':
        exits.push({ dir: ray.dir, color: tile.color });
        break;
      case 'target':
        // Crystals absorb the beam: lighting one ends that ray.
        break;
      default:
        exits.push({ dir: ray.dir, color: ray.color });
        break;
    }

    for (const exit of exits) {
      if (segments.length >= MAX_SEGMENTS) break;
      const [dr, dc] = DELTAS[exit.dir] as [number, number];
      const nr = ray.r + dr;
      const nc = ray.c + dc;
      if (nr < 0 || nr >= height || nc < 0 || nc >= width) {
        segments.push({ x1: cx, y1: cy, x2: cx + dc * 0.5, y2: cy + dr * 0.5, color: exit.color });
      } else {
        const [nx, ny] = center(nr, nc);
        segments.push({ x1: cx, y1: cy, x2: nx, y2: ny, color: exit.color });
        queue.push({ r: nr, c: nc, dir: exit.dir, color: exit.color, fromR: ray.r, fromC: ray.c });
      }
    }
  }

  let totalTargets = 0;
  for (let r = 0; r < height; r += 1) {
    for (let c = 0; c < width; c += 1) {
      if ((grid[r] as Tile[])[c]?.kind === 'target') totalTargets += 1;
    }
  }
  const won = totalTargets > 0 && litTargets.size >= totalTargets;
  return { segments, litTargets, won };
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.map((tile) => ({ ...tile })));
}

export function isRotatable(tile: Tile): tile is Extract<Tile, { kind: 'mirror' | 'splitter' }> {
  return (tile.kind === 'mirror' || tile.kind === 'splitter') && !tile.locked;
}

export function rotatableKeys(grid: Grid): string[] {
  const keys: string[] = [];
  grid.forEach((row, r) => {
    row.forEach((tile, c) => {
      if (isRotatable(tile)) keys.push(`${r},${c}`);
    });
  });
  return keys;
}

export function orientationsOf(grid: Grid): Record<string, number> {
  const result: Record<string, number> = {};
  grid.forEach((row, r) => {
    row.forEach((tile, c) => {
      if (tile.kind === 'mirror' || tile.kind === 'splitter') result[`${r},${c}`] = tile.orientation;
    });
  });
  return result;
}

/** Immutable 90° toggle for one mirror/splitter. Locked and non-rotatable tiles return the grid unchanged. */
export function rotateTile(grid: Grid, r: number, c: number): Grid {
  const row = grid[r];
  if (!row) return grid;
  const tile = row[c];
  if (!tile || !isRotatable(tile)) return grid;
  return grid.map((oldRow, ri) => {
    if (ri !== r) return oldRow;
    return oldRow.map((oldTile, ci) => {
      if (ci !== c) return oldTile;
      if (oldTile.kind === 'mirror' || oldTile.kind === 'splitter') {
        return { ...oldTile, orientation: (oldTile.orientation === 0 ? 1 : 0) as 0 | 1 };
      }
      return oldTile;
    });
  });
}

export function applySolution(grid: Grid, solution: Record<string, number>): Grid {
  return grid.map((row, r) =>
    row.map((tile, c) => {
      if (tile.kind !== 'mirror' && tile.kind !== 'splitter') return tile;
      if (tile.locked) return tile;
      const wanted = solution[`${r},${c}`];
      if (wanted === undefined) return tile;
      return { ...tile, orientation: (wanted === 1 ? 1 : 0) as 0 | 1 };
    }),
  );
}

/**
 * Exact minimum taps to solve from this grid's orientations, by exhaustive
 * search over rotatable tiles. Returns null when there are too many to
 * enumerate or no orientation assignment wins.
 */
export function bruteMinFlips(grid: Grid): number | null {
  const keys = rotatableKeys(grid);
  if (keys.length > 14) return null;
  const start = orientationsOf(grid);
  let best: number | null = null;
  const combos = 1 << keys.length;
  for (let mask = 0; mask < combos; mask += 1) {
    const record: Record<string, number> = {};
    let flips = 0;
    keys.forEach((key, i) => {
      const orientation = (mask >> i) & 1;
      record[key] = orientation;
      if (orientation !== start[key]) flips += 1;
    });
    if (best !== null && flips >= best) continue;
    if (trace(applySolution(grid, record)).won) best = flips;
  }
  return best;
}

export function countTargets(grid: Grid): number {
  let count = 0;
  for (const row of grid) {
    for (const tile of row) {
      if (tile.kind === 'target') count += 1;
    }
  }
  return count;
}
