import type { WinCondition } from './types';

export interface Cell {
  r: number;
  c: number;
  isMine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
  exploded: boolean;
  wrongFlag: boolean;
}

export interface Board {
  width: number;
  height: number;
  mineCount: number;
  cells: Cell[];
}

export interface RevealOutcome {
  board: Board;
  hitMine: boolean;
  explodedIndex: number | null;
}

const NEIGHBOR_CACHE = new Map<string, number[][]>();

export function neighborIndices(width: number, height: number): number[][] {
  const key = `${width}x${height}`;
  const cached = NEIGHBOR_CACHE.get(key);
  if (cached) return cached;
  const all: number[][] = [];
  for (let r = 0; r < height; r += 1) {
    for (let c = 0; c < width; c += 1) {
      const list: number[] = [];
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < height && nc >= 0 && nc < width) list.push(nr * width + nc);
        }
      }
      all.push(list);
    }
  }
  NEIGHBOR_CACHE.set(key, all);
  return all;
}

export function indexOf(width: number, r: number, c: number): number {
  return r * width + c;
}

export function inBounds(board: Board, r: number, c: number): boolean {
  return r >= 0 && r < board.height && c >= 0 && c < board.width;
}

export function cloneBoard(board: Board): Board {
  return {
    width: board.width,
    height: board.height,
    mineCount: board.mineCount,
    cells: board.cells.map((cell) => ({ ...cell })),
  };
}

export function buildBoard(width: number, height: number, mineIndices: Iterable<number>): Board {
  const mineSet = new Set(mineIndices);
  const neighbors = neighborIndices(width, height);
  const cells: Cell[] = [];
  for (let r = 0; r < height; r += 1) {
    for (let c = 0; c < width; c += 1) {
      const idx = r * width + c;
      const adjacent = (neighbors[idx] as number[]).filter((n) => mineSet.has(n)).length;
      cells.push({
        r,
        c,
        isMine: mineSet.has(idx),
        revealed: false,
        flagged: false,
        adjacent,
        exploded: false,
        wrongFlag: false,
      });
    }
  }
  return { width, height, mineCount: mineSet.size, cells };
}

export function createEmptyBoard(width: number, height: number, mineCount: number): Board {
  const board = buildBoard(width, height, []);
  board.mineCount = mineCount;
  return board;
}

export interface LayoutSpec {
  width: number;
  height: number;
  mines: [number, number][];
  revealed?: [number, number][];
  flags?: [number, number][];
}

export function createBoardFromLayout(layout: LayoutSpec): Board {
  const mineIndices = layout.mines.map(([r, c]) => indexOf(layout.width, r, c));
  const board = buildBoard(layout.width, layout.height, mineIndices);
  for (const [r, c] of layout.flags ?? []) {
    const cell = board.cells[indexOf(layout.width, r, c)];
    if (cell) cell.flagged = true;
  }
  for (const [r, c] of layout.revealed ?? []) {
    const cell = board.cells[indexOf(layout.width, r, c)];
    if (cell) cell.revealed = true;
  }
  return board;
}

export function countFlags(board: Board): number {
  return board.cells.filter((cell) => cell.flagged).length;
}

/** Mines left on the counter — deliberately allowed to go negative on over-flagging. */
export function remainingMines(board: Board): number {
  return board.mineCount - countFlags(board);
}

export function isWon(board: Board): boolean {
  return board.cells.every((cell) => cell.isMine || cell.revealed);
}

function floodReveal(board: Board, start: number): number {
  const neighbors = neighborIndices(board.width, board.height);
  let newly = 0;
  const stack: number[] = [start];
  while (stack.length > 0) {
    const idx = stack.pop() as number;
    const cell = board.cells[idx] as Cell;
    if (cell.revealed || cell.flagged || cell.isMine) continue;
    cell.revealed = true;
    newly += 1;
    if (cell.adjacent === 0) {
      for (const next of neighbors[idx] as number[]) {
        const target = board.cells[next] as Cell;
        if (!target.revealed && !target.flagged && !target.isMine) stack.push(next);
      }
    }
  }
  return newly;
}

export function reveal(board: Board, r: number, c: number): RevealOutcome | null {
  if (!inBounds(board, r, c)) return null;
  const idx = indexOf(board.width, r, c);
  const cell = board.cells[idx] as Cell;
  if (cell.revealed || cell.flagged) return null;
  const next = cloneBoard(board);
  if (cell.isMine) {
    const hit = next.cells[idx] as Cell;
    hit.revealed = true;
    hit.exploded = true;
    return { board: next, hitMine: true, explodedIndex: idx };
  }
  floodReveal(next, idx);
  return { board: next, hitMine: false, explodedIndex: null };
}

export function toggleFlag(board: Board, r: number, c: number): Board | null {
  if (!inBounds(board, r, c)) return null;
  const idx = indexOf(board.width, r, c);
  const cell = board.cells[idx] as Cell;
  if (cell.revealed) return null;
  const next = cloneBoard(board);
  const target = next.cells[idx] as Cell;
  target.flagged = !target.flagged;
  return next;
}

export function chord(board: Board, r: number, c: number): RevealOutcome | null {
  if (!inBounds(board, r, c)) return null;
  const idx = indexOf(board.width, r, c);
  const cell = board.cells[idx] as Cell;
  if (!cell.revealed || cell.isMine || cell.adjacent === 0) return null;
  const neighbors = neighborIndices(board.width, board.height)[idx] as number[];
  const flaggedCount = neighbors.filter((n) => (board.cells[n] as Cell).flagged).length;
  if (flaggedCount !== cell.adjacent) return null;
  const targets = neighbors.filter((n) => {
    const target = board.cells[n] as Cell;
    return !target.revealed && !target.flagged;
  });
  if (targets.length === 0) return null;

  const next = cloneBoard(board);
  let explodedIndex: number | null = null;
  for (const targetIdx of targets) {
    const target = next.cells[targetIdx] as Cell;
    if (target.isMine) {
      if (explodedIndex === null) explodedIndex = targetIdx;
    } else {
      floodReveal(next, targetIdx);
    }
  }
  if (explodedIndex !== null) {
    const hit = next.cells[explodedIndex] as Cell;
    hit.revealed = true;
    hit.exploded = true;
    return { board: next, hitMine: true, explodedIndex };
  }
  return { board: next, hitMine: false, explodedIndex: null };
}

/** Loss reveal: show every mine, mark the exploded one, and call out incorrect flags. */
export function revealAllMines(board: Board, explodedR: number, explodedC: number): Board {
  const next = cloneBoard(board);
  for (const cell of next.cells) {
    if (cell.isMine) {
      cell.revealed = true;
      if (cell.r === explodedR && cell.c === explodedC) cell.exploded = true;
    } else if (cell.flagged) {
      cell.wrongFlag = true;
    }
  }
  return next;
}

export function drillGoalSatisfied(board: Board, goal: WinCondition, chordCell: [number, number] | null): boolean {
  const flaggedAt = ([r, c]: [number, number]): boolean => {
    if (r < 0 || r >= board.height || c < 0 || c >= board.width) return false;
    return (board.cells[indexOf(board.width, r, c)] as Cell).flagged;
  };
  const revealedAt = ([r, c]: [number, number]): boolean => {
    if (r < 0 || r >= board.height || c < 0 || c >= board.width) return false;
    return (board.cells[indexOf(board.width, r, c)] as Cell).revealed;
  };
  switch (goal.type) {
    case 'flag-all':
      return goal.targets.every(flaggedAt);
    case 'reveal-all':
      return goal.targets.every(revealedAt);
    case 'flag-and-reveal':
      return goal.flags.every(flaggedAt) && goal.reveals.every(revealedAt);
    case 'chord-clear':
      return chordCell !== null && chordCell[0] === goal.r && chordCell[1] === goal.c;
    default:
      return false;
  }
}
