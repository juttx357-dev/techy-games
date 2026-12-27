import type { AiDifficulty, GameState, Player } from './types';
import { LINES, applyMove, legalMoves, opponent, winningMoves } from './ticTacToe';

export interface AiMove {
  cell: number;
}

export const AI_DIFFICULTY_LABELS: Record<AiDifficulty, string> = {
  1: 'Beginner',
  2: 'Casual',
  3: 'Club',
  4: 'Master',
};

/** Minimum thinking time per move so the robot reads as a thinking opponent, not a instant snap. */
const DELAY_RANGES_MS: Record<AiDifficulty, readonly [number, number]> = {
  1: [500, 900],
  2: [700, 1100],
  3: [900, 1400],
  4: [1100, 1700],
};

export function robotDelayMs(difficulty: AiDifficulty): number {
  const [lo, hi] = DELAY_RANGES_MS[difficulty];
  return lo + Math.random() * (hi - lo);
}

const MOVE_ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7];

function orderedLegal(state: GameState): number[] {
  const legal = new Set(legalMoves(state));
  return MOVE_ORDER.filter((cell) => legal.has(cell));
}

function evaluateHeuristic(state: GameState, root: Player): number {
  let score = 0;
  for (const line of LINES) {
    const values = line.map((i) => state.cells[i]);
    const mine = values.filter((v) => v === root).length;
    const theirs = values.filter((v) => v === opponent(root)).length;
    if (mine > 0 && theirs > 0) continue;
    if (mine === 2) score += 120;
    else if (mine === 1) score += 10;
    if (theirs === 2) score -= 135;
    else if (theirs === 1) score -= 10;
  }
  if (state.cells[4] === root) score += 24;
  else if (state.cells[4] === opponent(root)) score -= 24;
  return score;
}

function minimax(state: GameState, depth: number, alpha: number, beta: number, ply: number, root: Player): number {
  if (state.winner !== null) {
    if (state.winner === 'D') return 0;
    const magnitude = 10000 - ply * 10;
    return state.winner === root ? magnitude : -magnitude;
  }
  if (depth === 0) return evaluateHeuristic(state, root);

  const moves = orderedLegal(state);
  const maximizing = state.nextTurn === root;
  if (maximizing) {
    let best = Number.NEGATIVE_INFINITY;
    for (const cell of moves) {
      const next = applyMove(state, cell);
      if (!next) continue;
      best = Math.max(best, minimax(next, depth - 1, alpha, beta, ply + 1, root));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Number.POSITIVE_INFINITY;
  for (const cell of moves) {
    const next = applyMove(state, cell);
    if (!next) continue;
    best = Math.min(best, minimax(next, depth - 1, alpha, beta, ply + 1, root));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function searchMove(state: GameState, maxDepth: number): AiMove | null {
  const moves = orderedLegal(state);
  if (moves.length === 0) return null;
  const root = state.nextTurn;
  let bestCell: number | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  let alpha = Number.NEGATIVE_INFINITY;
  for (const cell of moves) {
    const next = applyMove(state, cell);
    if (!next) continue;
    const score = minimax(next, maxDepth - 1, alpha, Number.POSITIVE_INFINITY, 1, root);
    if (score > bestScore) {
      bestScore = score;
      bestCell = cell;
    }
    alpha = Math.max(alpha, bestScore);
  }
  return bestCell !== null ? { cell: bestCell } : null;
}

function beginnerMove(state: GameState): AiMove | null {
  const moves = legalMoves(state);
  if (moves.length === 0) return null;
  const wins = winningMoves(state.cells, state.nextTurn);
  if (wins.length > 0 && Math.random() < 0.5) {
    return { cell: wins[Math.floor(Math.random() * wins.length)] as number };
  }
  return { cell: moves[Math.floor(Math.random() * moves.length)] as number };
}

function casualMove(state: GameState): AiMove | null {
  const moves = legalMoves(state);
  if (moves.length === 0) return null;
  const foe = opponent(state.nextTurn);
  const foeThreats = winningMoves(state.cells, foe);
  let best: AiMove | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const cell of moves) {
    const next = applyMove(state, cell);
    if (!next) continue;
    let score = Math.random() * 4;
    if (next.winner === state.nextTurn) score += 10000;
    if (foeThreats.includes(cell)) score += 700;
    if (cell === 4) score += 40;
    if (cell % 2 === 0) score += 12;
    // Small bonus for building a two-in-a-row threat of our own.
    const threatsAfter = winningMoves(next.cells, state.nextTurn).length;
    score += threatsAfter * 25;
    if (score > bestScore) {
      bestScore = score;
      best = { cell };
    }
  }
  return best;
}

export function findAiMove(state: GameState, difficulty: AiDifficulty): AiMove | null {
  if (state.winner !== null) return null;
  switch (difficulty) {
    case 1:
      return beginnerMove(state);
    case 2:
      return casualMove(state);
    case 3:
      return searchMove(state, 4);
    case 4:
      return searchMove(state, 9);
    default:
      return casualMove(state);
  }
}
