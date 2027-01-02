import type { CellValue, GameState, Move, Player, Variant, WinCondition } from './types';

export const COLS = 7;
export const ROWS = 6;

export function opponent(player: Player): Player {
  return player === 1 ? 2 : 1;
}

export function createInitialState(mode: Variant): GameState {
  const state: GameState = {
    grid: Array.from({ length: ROWS }, () => Array<CellValue>(COLS).fill(null)),
    nextTurn: 1,
    mode,
    winner: null,
    winningLine: null,
    lastMove: null,
    positionCounts: {},
    drawReason: null,
  };
  state.positionCounts[positionKey(state)] = 1;
  return state;
}

export function positionKey(state: GameState): string {
  const flat = state.grid.map((row) => row.map((cell) => (cell === null ? '.' : String(cell))).join('')).join('/');
  return `${flat}|${state.nextTurn}`;
}

export function isColumnFull(grid: CellValue[][], col: number): boolean {
  return grid[0]?.[col] !== null && grid[0]?.[col] !== undefined;
}

export function canPop(state: GameState, col: number): boolean {
  if (state.mode !== 'popout') return false;
  if (col < 0 || col >= COLS) return false;
  return state.grid[ROWS - 1]?.[col] === state.nextTurn;
}

export function canApply(state: GameState, move: Move): boolean {
  if (state.winner !== null) return false;
  if (move.col < 0 || move.col >= COLS) return false;
  if (move.kind === 'drop') return !isColumnFull(state.grid, move.col);
  return canPop(state, move.col);
}

export function dropRow(grid: CellValue[][], col: number): number {
  for (let r = ROWS - 1; r >= 0; r -= 1) {
    if (grid[r]?.[col] === null) return r;
  }
  return -1;
}

export function legalMoves(state: GameState): Move[] {
  if (state.winner !== null) return [];
  const moves: Move[] = [];
  for (let col = 0; col < COLS; col += 1) {
    if (!isColumnFull(state.grid, col)) moves.push({ kind: 'drop', col });
  }
  if (state.mode === 'popout') {
    for (let col = 0; col < COLS; col += 1) {
      if (canPop(state, col)) moves.push({ kind: 'pop', col });
    }
  }
  return moves;
}

const DIRECTIONS: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function findWinningWindow(grid: CellValue[][], player: Player): [number, number][] | null {
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      for (const [dr, dc] of DIRECTIONS) {
        const cells: [number, number][] = [];
        let ok = true;
        for (let k = 0; k < 4; k += 1) {
          const rr = r + dr * k;
          const cc = c + dc * k;
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || grid[rr]?.[cc] !== player) {
            ok = false;
            break;
          }
          cells.push([rr, cc]);
        }
        if (ok) return cells;
      }
    }
  }
  return null;
}

export function hasFour(grid: CellValue[][], player: Player): boolean {
  return findWinningWindow(grid, player) !== null;
}

function cloneGrid(grid: CellValue[][]): CellValue[][] {
  return grid.map((row) => [...row]);
}

function boardFull(grid: CellValue[][]): boolean {
  return grid.every((row) => row.every((cell) => cell !== null));
}

export function applyMove(state: GameState, move: Move): GameState | null {
  if (!canApply(state, move)) return null;
  const mover = state.nextTurn;
  const grid = cloneGrid(state.grid);

  if (move.kind === 'drop') {
    const r = dropRow(grid, move.col);
    if (r < 0) return null;
    (grid[r] as CellValue[])[move.col] = mover;
  } else {
    for (let r = ROWS - 1; r > 0; r -= 1) {
      (grid[r] as CellValue[])[move.col] = grid[r - 1]?.[move.col] ?? null;
    }
    (grid[0] as CellValue[])[move.col] = null;
  }

  const moverLine = findWinningWindow(grid, mover);
  const opponentLine = findWinningWindow(grid, opponent(mover));

  let winner: Player | 'D' | null = null;
  let winningLine: [number, number][] | null = null;
  let drawReason: GameState['drawReason'] = null;

  if (moverLine) {
    winner = mover;
    winningLine = moverLine;
  } else if (opponentLine) {
    winner = opponent(mover);
    winningLine = opponentLine;
  }

  const positionCounts = { ...state.positionCounts };
  if (winner === null) {
    if (state.mode === 'popout') {
      const draft: GameState = { ...state, grid, nextTurn: opponent(mover), winner: null, winningLine: null, lastMove: move, positionCounts, drawReason: null };
      const key = positionKey(draft);
      const count = (positionCounts[key] ?? 0) + 1;
      positionCounts[key] = count;
      if (count >= 3) {
        winner = 'D';
        drawReason = 'repetition';
      }
    }
    if (winner === null && boardFull(grid)) {
      winner = 'D';
      drawReason = 'board-full';
    }
  }

  return {
    grid,
    nextTurn: opponent(mover),
    mode: state.mode,
    winner,
    winningLine,
    lastMove: move,
    positionCounts,
    drawReason,
  };
}

export interface LayoutSpec {
  rows: string[];
  nextTurn: Player;
  mode?: Variant;
}

/** Builds a state from 6 row strings of 7 chars ('1' | '2' | '.') — used for trainer drills. */
export function stateFromLayout(layout: LayoutSpec): GameState {
  const mode = layout.mode ?? 'classic';
  if (layout.rows.length !== ROWS) throw new Error('layout needs exactly 6 rows');
  const grid: CellValue[][] = layout.rows.map((row) => {
    if (row.length !== COLS) throw new Error(`layout row must be 7 chars: "${row}"`);
    return row.split('').map((ch) => {
      if (ch === '1') return 1 as Player;
      if (ch === '2') return 2 as Player;
      if (ch === '.') return null;
      throw new Error(`layout char must be 1, 2 or .: "${ch}"`);
    });
  });
  for (let c = 0; c < COLS; c += 1) {
    for (let r = 0; r < ROWS - 1; r += 1) {
      if (grid[r]?.[c] !== null && grid[r + 1]?.[c] === null) {
        throw new Error(`layout column ${c} floats: cell (${r},${c}) has nothing beneath it`);
      }
    }
  }
  const p1Line = findWinningWindow(grid, 1);
  const p2Line = findWinningWindow(grid, 2);
  let winner: Player | 'D' | null = null;
  let winningLine: [number, number][] | null = null;
  if (p1Line) {
    winner = 1;
    winningLine = p1Line;
  } else if (p2Line) {
    winner = 2;
    winningLine = p2Line;
  } else if (boardFull(grid)) {
    winner = 'D';
  }
  const state: GameState = {
    grid,
    nextTurn: layout.nextTurn,
    mode,
    winner,
    winningLine,
    lastMove: null,
    positionCounts: {},
    drawReason: winner === 'D' ? 'board-full' : null,
  };
  state.positionCounts[positionKey(state)] = 1;
  return state;
}

export function isWinningMove(state: GameState, move: Move): boolean {
  const next = applyMove(state, move);
  return next !== null && next.winner === state.nextTurn;
}

export function winningMovesFor(state: GameState, player: Player): Move[] {
  const probe: GameState = { ...state, nextTurn: player, winner: null };
  return legalMoves(probe).filter((move) => isWinningMove(probe, move));
}

export function satisfiesWinCondition(state: GameState, move: Move, condition: WinCondition): boolean {
  if (!canApply(state, move)) return false;
  switch (condition.type) {
    case 'exact-move':
      return move.kind === condition.move.kind && move.col === condition.move.col;
    case 'win-in-one':
      return isWinningMove(state, move);
    case 'block-threat': {
      const threats = winningMovesFor(state, opponent(state.nextTurn));
      return threats.some((threat) => threat.kind === 'drop' && threat.col === move.col);
    }
    case 'pop-out-win': {
      if (move.kind !== 'pop') return false;
      const next = applyMove(state, move);
      return next !== null && next.winner === state.nextTurn;
    }
    default:
      return false;
  }
}
