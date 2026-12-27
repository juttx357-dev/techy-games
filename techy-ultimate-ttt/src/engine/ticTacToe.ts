import type { CellValue, DrillGoal, GameState, Player } from './types';

export const LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function opponent(player: Player): Player {
  return player === 'X' ? 'O' : 'X';
}

export function createInitialState(): GameState {
  return {
    cells: Array<CellValue>(9).fill(null),
    nextTurn: 'X',
    winner: null,
    winningLine: null,
    lastMove: null,
  };
}

export function evaluateCells(cells: CellValue[]): { winner: Player | 'D' | null; line: number[] | null } {
  for (const line of LINES) {
    const [a, b, c] = line as [number, number, number];
    const value = cells[a];
    if (value !== null && value === cells[b] && value === cells[c]) {
      return { winner: value, line: [...line] };
    }
  }
  if (cells.every((c) => c !== null)) return { winner: 'D', line: null };
  return { winner: null, line: null };
}

export function isLegalMove(state: GameState, cell: number): boolean {
  if (state.winner !== null) return false;
  if (cell < 0 || cell > 8) return false;
  return state.cells[cell] === null;
}

export function legalMoves(state: GameState): number[] {
  if (state.winner !== null) return [];
  const moves: number[] = [];
  for (let cell = 0; cell < 9; cell += 1) {
    if (state.cells[cell] === null) moves.push(cell);
  }
  return moves;
}

export function applyMove(state: GameState, cell: number): GameState | null {
  if (!isLegalMove(state, cell)) return null;
  const player = state.nextTurn;
  const cells = [...state.cells];
  cells[cell] = player;
  const { winner, line } = evaluateCells(cells);
  return {
    cells,
    nextTurn: opponent(player),
    winner,
    winningLine: line,
    lastMove: { cell },
  };
}

/** Cells that would complete a three-in-a-row for `player` on the next move. */
export function winningMoves(cells: CellValue[], player: Player): number[] {
  const found = new Set<number>();
  for (const line of LINES) {
    const values = line.map((i) => cells[i]);
    const mine = values.filter((v) => v === player).length;
    const emptyIndex = line.find((i) => cells[i] === null);
    if (mine === 2 && emptyIndex !== undefined) found.add(emptyIndex);
  }
  return [...found].sort((a, b) => a - b);
}

/** Builds a state from a 9-char layout string ('X' | 'O' | '.') — used for trainer drills. */
export function stateFromLayout(layout: string, nextTurn: Player): GameState {
  if (layout.length !== 9) throw new Error(`layout must be 9 chars: "${layout}"`);
  const cells: CellValue[] = layout.split('').map((ch) => {
    if (ch === 'X') return 'X';
    if (ch === 'O') return 'O';
    if (ch === '.') return null;
    throw new Error(`layout char must be X, O or .: "${ch}"`);
  });
  const { winner, line } = evaluateCells(cells);
  return {
    cells,
    nextTurn,
    winner,
    winningLine: line,
    lastMove: null,
  };
}

export function satisfiesDrillGoal(state: GameState, cell: number, goal: DrillGoal): boolean {
  if (!isLegalMove(state, cell)) return false;
  switch (goal.type) {
    case 'exact-move':
      return cell === goal.cell;
    case 'winning-move': {
      const next = applyMove(state, cell);
      return next !== null && next.winner === state.nextTurn;
    }
    case 'blocking-move':
      return winningMoves(state.cells, opponent(state.nextTurn)).includes(cell);
    default:
      return false;
  }
}
