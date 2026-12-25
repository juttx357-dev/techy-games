import type { Direction, SlideResult, Tile } from './types';

/**
 * Pure 2048 board math — zero React dependencies.
 * Tiles carry stable ids so React can animate them by transform.
 * A merge keeps both source tiles mounted as `removing` ghosts sliding into
 * the destination, plus the merged tile C with justMerged set; the caller
 * prunes ghosts after the 140ms slide phase.
 */

function maxId(tiles: Tile[]): number {
  return tiles.reduce((max, t) => Math.max(max, t.id), 0);
}

function logical(tiles: Tile[]): Tile[] {
  return tiles.filter((t) => !t.removing);
}

export function cloneTiles(tiles: Tile[]): Tile[] {
  return logical(tiles).map((t) => ({ ...t, isNew: false, justMerged: false, removing: undefined }));
}

export function clearTileFlags(tiles: Tile[]): Tile[] {
  return tiles.map((t) => ({ ...t, isNew: false, justMerged: false, removing: undefined }));
}

function linePositions(size: number, direction: Direction, line: number): Array<{ row: number; col: number }> {
  const positions: Array<{ row: number; col: number }> = [];
  for (let i = 0; i < size; i += 1) {
    switch (direction) {
      case 'left':
        positions.push({ row: line, col: i });
        break;
      case 'right':
        positions.push({ row: line, col: size - 1 - i });
        break;
      case 'up':
        positions.push({ row: i, col: line });
        break;
      case 'down':
        positions.push({ row: size - 1 - i, col: line });
        break;
    }
  }
  return positions;
}

export function slideBoard(inputTiles: Tile[], size: number, direction: Direction): SlideResult {
  const tiles = logical(inputTiles);
  const byPosition = new Map<string, Tile>();
  const originalById = new Map<number, Tile>();
  for (const tile of tiles) {
    byPosition.set(`${tile.row},${tile.col}`, tile);
    originalById.set(tile.id, tile);
  }

  let nextId = maxId(tiles) + 1;
  const output: Tile[] = [];
  let gained = 0;
  let maxMergedValue = 0;

  for (let line = 0; line < size; line += 1) {
    const positions = linePositions(size, direction, line);
    const placed: Array<{ value: number; merged: boolean; outputIndex: number } | undefined> = [];
    let cursor = 0;
    for (const pos of positions) {
      const tile = byPosition.get(`${pos.row},${pos.col}`);
      if (!tile) continue;
      const lastIndex = cursor - 1;
      const existing = lastIndex >= 0 ? placed[lastIndex] : undefined;
      if (existing && !existing.merged && existing.value === tile.value) {
        const dest = positions[lastIndex] as { row: number; col: number };
        const sourceA = output[existing.outputIndex] as Tile;
        output[existing.outputIndex] = { ...sourceA, row: dest.row, col: dest.col, removing: true };
        output.push({ ...tile, row: dest.row, col: dest.col, removing: true });
        const mergedTile: Tile = {
          id: nextId,
          row: dest.row,
          col: dest.col,
          value: tile.value * 2,
          isNew: false,
          justMerged: true,
        };
        nextId += 1;
        output.push(mergedTile);
        placed[lastIndex] = { value: mergedTile.value, merged: true, outputIndex: output.length - 1 };
        gained += mergedTile.value;
        maxMergedValue = Math.max(maxMergedValue, mergedTile.value);
        // cursor stays: the merged slot is consumed, the next tile goes after it.
      } else {
        const dest = positions[cursor] as { row: number; col: number };
        const placedTile: Tile = {
          ...tile,
          row: dest.row,
          col: dest.col,
          isNew: false,
          justMerged: false,
          removing: undefined,
        };
        output.push(placedTile);
        placed[cursor] = { value: tile.value, merged: false, outputIndex: output.length - 1 };
        cursor += 1;
      }
    }
  }

  const moved =
    gained > 0 ||
    output.some((t) => {
      const orig = originalById.get(t.id);
      return orig !== undefined && (orig.row !== t.row || orig.col !== t.col);
    });

  return {
    tiles: moved ? output : cloneTiles(tiles),
    logicalTiles: moved ? output.filter((t) => !t.removing) : cloneTiles(tiles),
    moved,
    gained,
    maxMergedValue,
  };
}

export function spawnTile(tiles: Tile[], size: number, nextRandom: () => number): Tile | null {
  const logicalTiles = logical(tiles);
  const occupied = new Set(logicalTiles.map((t) => `${t.row},${t.col}`));
  const empty: Array<{ row: number; col: number }> = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (!occupied.has(`${row},${col}`)) empty.push({ row, col });
    }
  }
  if (empty.length === 0) return null;
  const pick = empty[Math.min(empty.length - 1, Math.floor(nextRandom() * empty.length))] as {
    row: number;
    col: number;
  };
  const value = nextRandom() < 0.9 ? 2 : 4;
  return {
    id: maxId(logicalTiles) + 1,
    row: pick.row,
    col: pick.col,
    value,
    isNew: true,
    justMerged: false,
  };
}

export function initialTiles(size: number, nextRandom: () => number): Tile[] {
  const first = spawnTile([], size, nextRandom);
  if (!first) return [];
  const second = spawnTile([first], size, nextRandom);
  return second ? [first, second] : [first];
}

export function canMove(tiles: Tile[], size: number): boolean {
  const logicalTiles = logical(tiles);
  if (logicalTiles.length < size * size) return true;
  const grid = new Map<string, number>();
  for (const tile of logicalTiles) grid.set(`${tile.row},${tile.col}`, tile.value);
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const value = grid.get(`${row},${col}`);
      if (value !== undefined) {
        if (grid.get(`${row},${col + 1}`) === value) return true;
        if (grid.get(`${row + 1},${col}`) === value) return true;
      }
    }
  }
  return false;
}

export function highestTile(tiles: Tile[]): number {
  return logical(tiles).reduce((max, t) => Math.max(max, t.value), 0);
}

export function gridValues(tiles: Tile[], size: number): number[][] {
  const grid: number[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
  for (const tile of logical(tiles)) {
    const row = grid[tile.row];
    if (row) row[tile.col] = tile.value;
  }
  return grid;
}
