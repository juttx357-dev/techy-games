import type { AiDifficulty, GameState, Move, Player } from './types';
import { ROWS, applyMove, dropRow, hasFour, isWinningMove, legalMoves, opponent, winningMovesFor } from './gravityFour';

export interface AiMove {
  kind: 'drop' | 'pop';
  col: number;
}

export const AI_DIFFICULTY_LABELS: Record<AiDifficulty, string> = {
  1: 'Beginner',
  2: 'Casual',
  3: 'Club',
  4: 'Master',
};

const SEARCH_CAPS_MS: Record<3 | 4, number> = { 3: 900, 4: 1500 };
const CENTER_ORDER = [3, 2, 4, 1, 5, 0, 6];

class TimeUp extends Error {
  constructor() {
    super('search deadline reached');
    this.name = 'TimeUp';
  }
}

interface SearchContext {
  root: Player;
  deadline: number;
  nodes: number;
}

function toAiMove(move: Move): AiMove {
  return { kind: move.kind, col: move.col };
}

function orderMoves(state: GameState, moves: Move[]): Move[] {
  const wins = moves.filter((move) => isWinningMove(state, move));
  const rest = moves.filter((move) => !wins.includes(move));
  const dropOrder = (a: Move, b: Move): number => CENTER_ORDER.indexOf(a.col) - CENTER_ORDER.indexOf(b.col);
  wins.sort(dropOrder);
  rest.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'drop' ? -1 : 1;
    return CENTER_ORDER.indexOf(a.col) - CENTER_ORDER.indexOf(b.col);
  });
  return [...wins, ...rest];
}

function isPoisonDrop(state: GameState, move: Move, foe: Player): boolean {
  if (move.kind !== 'drop') return false;
  const next = applyMove(state, move);
  if (!next || next.winner !== null) return false;
  return winningMovesFor(next, foe).some((reply) => reply.kind === 'drop');
}

function evaluate(state: GameState, root: Player, master: boolean): number {
  if (state.winner === root) return 1000000;
  if (state.winner === opponent(root)) return -1000000;
  if (state.winner === 'D') return 0;

  let score = 0;
  const foe = opponent(root);

  const windows = (player: Player): number => {
    let total = 0;
    const grid = state.grid;
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const dirs: Array<[number, number]> = [[0, 1], [1, 0], [1, 1], [1, -1]];
        for (const [dr, dc] of dirs) {
          const endR = r + dr * 3;
          const endC = c + dc * 3;
          if (endR < 0 || endR >= ROWS || endC < 0 || endC >= 7) continue;
          let mine = 0;
          let theirs = 0;
          let empty = 0;
          for (let k = 0; k < 4; k += 1) {
            const value = grid[r + dr * k]?.[c + dc * k];
            if (value === player) mine += 1;
            else if (value === null) empty += 1;
            else theirs += 1;
          }
          if (mine > 0 && theirs > 0) continue;
          if (mine === 3 && empty === 1) total += 50;
          else if (mine === 2 && empty === 2) total += 10;
          else if (mine === 1 && empty === 3) total += 1;
        }
      }
    }
    return total;
  };

  score += windows(root) * 2;
  score -= windows(foe) * 3;

  const centerWeights = [0, 1, 2, 4, 2, 1, 0];
  for (let c = 0; c < 7; c += 1) {
    const weight = centerWeights[c] as number;
    for (let r = 0; r < ROWS; r += 1) {
      const value = state.grid[r]?.[c];
      if (value === root) score += weight * 3;
      else if (value === foe) score -= weight * 3;
    }
  }

  if (master) {
    const parityThreats = (player: Player): number => {
      let threats = 0;
      for (let c = 0; c < 7; c += 1) {
        const landing = dropRow(state.grid, c);
        if (landing < 0) continue;
        const matchesParity = player === 1 ? landing % 2 === 0 : landing % 2 === 1;
        if (!matchesParity) continue;
        const probe: GameState = { ...state, nextTurn: player, winner: null };
        if (winningMovesFor(probe, player).some((move) => move.kind === 'drop' && move.col === c)) threats += 1;
      }
      return threats;
    };
    if (root === 1) score += parityThreats(1) * 40 - parityThreats(2) * 55;
    else score += parityThreats(2) * 40 - parityThreats(1) * 55;
  }

  if (state.mode === 'popout') {
    const myPops = legalMoves(state).filter((move) => move.kind === 'pop').length;
    score += state.nextTurn === root ? myPops * 4 : -myPops * 4;
  }

  return score;
}

function negamax(state: GameState, depth: number, alpha: number, beta: number, ply: number, ctx: SearchContext): number {
  ctx.nodes += 1;
  if (ctx.nodes % 1024 === 0 && Date.now() > ctx.deadline) throw new TimeUp();
  if (state.winner !== null) {
    if (state.winner === 'D') return 0;
    const magnitude = 1000000 - ply * 1000;
    return state.winner === ctx.root ? magnitude : -magnitude;
  }
  if (depth === 0) return evaluate(state, ctx.root, true);

  const moves = orderMoves(state, legalMoves(state));
  if (moves.length === 0) return evaluate(state, ctx.root, true);

  const maximizing = state.nextTurn === ctx.root;
  if (maximizing) {
    let best = Number.NEGATIVE_INFINITY;
    for (const move of moves) {
      const next = applyMove(state, move);
      if (!next) continue;
      best = Math.max(best, negamax(next, depth - 1, alpha, beta, ply + 1, ctx));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Number.POSITIVE_INFINITY;
  for (const move of moves) {
    const next = applyMove(state, move);
    if (!next) continue;
    best = Math.min(best, negamax(next, depth - 1, alpha, beta, ply + 1, ctx));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function searchRoot(state: GameState, depth: number, ctx: SearchContext): AiMove | null {
  const moves = orderMoves(state, legalMoves(state));
  let bestMove: AiMove | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  let alpha = Number.NEGATIVE_INFINITY;
  for (const move of moves) {
    const next = applyMove(state, move);
    if (!next) continue;
    const score = depth <= 1 ? evaluate(next, ctx.root, true) : negamax(next, depth - 1, alpha, Number.POSITIVE_INFINITY, 1, ctx);
    if (score > bestScore) {
      bestScore = score;
      bestMove = toAiMove(move);
    }
    alpha = Math.max(alpha, bestScore);
  }
  return bestMove;
}

function searchMove(state: GameState, difficulty: 3 | 4): AiMove | null {
  const moves = legalMoves(state);
  if (moves.length === 0) return null;
  const ctx: SearchContext = {
    root: state.nextTurn,
    deadline: Date.now() + SEARCH_CAPS_MS[difficulty],
    nodes: 0,
  };
  let best: AiMove | null = null;
  const maxDepth = Math.min(12, moves.length + 4);
  for (let depth = 1; depth <= maxDepth; depth += 1) {
    try {
      const candidate = searchRoot(state, depth, ctx);
      if (candidate) best = candidate;
    } catch (error) {
      if (error instanceof TimeUp) break;
      throw error;
    }
    if (Date.now() >= ctx.deadline) break;
  }
  return best ?? toAiMove(moves[0] as Move);
}

function beginnerMove(state: GameState): AiMove | null {
  const moves = legalMoves(state);
  if (moves.length === 0) return null;
  const wins = moves.filter((move) => isWinningMove(state, move));
  if (wins.length > 0 && Math.random() < 0.5) {
    return toAiMove(wins[Math.floor(Math.random() * wins.length)] as Move);
  }
  return toAiMove(moves[Math.floor(Math.random() * moves.length)] as Move);
}

function casualMove(state: GameState): AiMove | null {
  const moves = legalMoves(state);
  if (moves.length === 0) return null;
  const foe = opponent(state.nextTurn);
  let best: AiMove | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const move of moves) {
    const next = applyMove(state, move);
    if (!next) continue;
    let score = Math.random() * 3 + (3 - Math.abs(move.col - 3)) * 2;
    if (next.winner === state.nextTurn) score += 100000;
    if (winningMovesFor(state, foe).some((threat) => threat.kind === 'drop' && threat.col === move.col)) score += 9000;
    if (state.mode === 'popout' && move.kind === 'pop') score -= 40;
    if (isPoisonDrop(state, move, foe)) score -= 500;
    if (score > bestScore) {
      bestScore = score;
      best = toAiMove(move);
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
    case 4:
      return searchMove(state, difficulty);
    default:
      return casualMove(state);
  }
}

export function moveWinsImmediately(state: GameState, move: Move): boolean {
  return isWinningMove(state, move);
}

export function hasImmediateWin(state: GameState, player: Player): boolean {
  return winningMovesFor(state, player).length > 0;
}

export function boardHasFour(state: GameState, player: Player): boolean {
  return hasFour(state.grid, player);
}
