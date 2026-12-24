import { Chess } from 'chess.js';
import type { Move } from 'chess.js';
import { evaluateWhite, PIECE_VALUES } from './evaluate';

export type Difficulty = 'beginner' | 'casual' | 'club' | 'master';

export interface AiMove {
  from: string;
  to: string;
  promotion?: string;
}

const MATE_SCORE = 100_000;
const MASTER_TIME_MS = 1500;
const MASTER_MAX_DEPTH = 4;
const QUIESCENCE_MAX_PLY = 4;

interface LevelConfig {
  maxDepth: number;
  iterative: boolean;
  timeMs: number;
  quiescence: boolean;
  kingSafety: boolean;
  mobility: boolean;
}

function configFor(level: Difficulty): LevelConfig {
  switch (level) {
    case 'beginner':
      return { maxDepth: 1, iterative: false, timeMs: 0, quiescence: false, kingSafety: false, mobility: false };
    case 'casual':
      return { maxDepth: 2, iterative: true, timeMs: 2000, quiescence: false, kingSafety: false, mobility: false };
    case 'club':
      return { maxDepth: 3, iterative: true, timeMs: 2500, quiescence: false, kingSafety: false, mobility: true };
    case 'master':
      return { maxDepth: MASTER_MAX_DEPTH, iterative: true, timeMs: MASTER_TIME_MS, quiescence: true, kingSafety: true, mobility: true };
  }
}

const TIMEOUT = Symbol('search-timeout');

interface SearchState {
  deadline: number;
  nodes: number;
  quiescence: boolean;
  kingSafety: boolean;
  mobility: boolean;
}

function checkDeadline(state: SearchState): void {
  state.nodes += 1;
  // Frequent enough that time budgets are honoured closely even on slow devices.
  if (state.deadline > 0 && state.nodes % 32 === 0 && Date.now() > state.deadline) {
    throw TIMEOUT;
  }
}

function evalFor(chess: Chess, state: SearchState): number {
  return sideSign(chess) * evaluateWhite(chess, { kingSafety: state.kingSafety, mobility: state.mobility });
}

/** MVV-LVA capture ordering: most valuable victim first, promotions boosted. */
function orderMoves(moves: Move[]): Move[] {
  return [...moves].sort((a, b) => moveScore(b) - moveScore(a));
}

function moveScore(move: Move): number {
  let score = 0;
  if (move.captured) {
    score += PIECE_VALUES[move.captured] * 10 - Math.floor(PIECE_VALUES[move.piece] / 100);
  }
  if (move.promotion) score += PIECE_VALUES[move.promotion] + 500;
  return score;
}

function sideSign(chess: Chess): number {
  return chess.turn() === 'w' ? 1 : -1;
}

function quiescence(chess: Chess, alpha: number, beta: number, ply: number, state: SearchState): number {
  checkDeadline(state);
  // In check, stand-pat is illegal (you cannot "pass"): search every evasion.
  if (chess.isCheck()) {
    if (ply >= QUIESCENCE_MAX_PLY) return evalFor(chess, state);
    const evasions = orderMoves(chess.moves({ verbose: true }));
    if (evasions.length === 0) return -MATE_SCORE + ply;
    let best = -Infinity;
    let a = alpha;
    for (const move of evasions) {
      chess.move(move);
      const score = -quiescence(chess, -beta, -a, ply + 1, state);
      chess.undo();
      if (score > best) best = score;
      if (best > a) a = best;
      if (a >= beta) break;
    }
    return best;
  }
  const standPat = evalFor(chess, state);
  if (ply >= QUIESCENCE_MAX_PLY) return standPat;
  if (standPat >= beta) return standPat;
  let best = standPat;
  let a = alpha;
  const captures = orderMoves(chess.moves({ verbose: true }).filter((m) => m.isCapture()));
  for (const move of captures) {
    // Delta pruning: even winning this victim back cannot raise alpha — skip.
    if (move.captured && standPat + PIECE_VALUES[move.captured] + 200 < a) continue;
    chess.move(move);
    const score = -quiescence(chess, -beta, -a, ply + 1, state);
    chess.undo();
    if (score > best) best = score;
    if (best > a) a = best;
    if (a >= beta) break;
  }
  return best;
}

function negamax(chess: Chess, depth: number, alpha: number, beta: number, ply: number, state: SearchState): number {
  checkDeadline(state);
  if (chess.isDraw() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) return 0;
  if (depth === 0) {
    return state.quiescence ? quiescence(chess, alpha, beta, 0, state) : evalFor(chess, state);
  }
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) {
    return chess.isCheck() ? -MATE_SCORE + ply : 0;
  }
  let best = -Infinity;
  let a = alpha;
  for (const move of orderMoves(moves)) {
    chess.move(move);
    const score = -negamax(chess, depth - 1, -beta, -a, ply + 1, state);
    chess.undo();
    if (score > best) best = score;
    if (best > a) a = best;
    if (a >= beta) break;
  }
  return best;
}

function moveToAi(move: Move): AiMove {
  return move.promotion ? { from: move.from, to: move.to, promotion: move.promotion } : { from: move.from, to: move.to };
}

function searchRoot(chess: Chess, depth: number, state: SearchState): { move: Move; score: number } | null {
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return null;
  let best: Move = moves[0] as Move;
  let bestScore = -Infinity;
  let alpha = -Infinity;
  for (const move of moves) {
    chess.move(move);
    const score = -negamax(chess, depth - 1, -Infinity, -alpha, 1, state);
    chess.undo();
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
    if (score > alpha) alpha = score;
  }
  return { move: best, score: bestScore };
}

/** Beginner flavour: depth 1, then pick with controlled randomness among top candidates. */
function beginnerMove(chess: Chess, state: SearchState): AiMove | null {
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return null;
  const scored = moves.map((move) => {
    chess.move(move);
    const score = -negamax(chess, 0, -Infinity, Infinity, 1, state);
    chess.undo();
    return { move, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const roll = Math.random();
  let pool: Move[];
  if (roll < 0.55) {
    pool = scored.slice(0, 2).map((s) => s.move);
  } else if (roll < 0.85) {
    pool = scored.slice(0, 5).map((s) => s.move);
  } else {
    pool = scored.slice(0, Math.min(10, scored.length)).map((s) => s.move);
  }
  const pick = pool[Math.floor(Math.random() * pool.length)] ?? (scored[0]?.move as Move);
  return moveToAi(pick);
}

/**
 * Find the best move for `level` in position `fen`.
 * Master uses iterative deepening 1 -> 4 under a strict 1500ms budget and
 * keeps the last fully completed depth if time runs out mid-search.
 */
export function findBestMove(fen: string, level: Difficulty): AiMove | null {
  const chess = new Chess(fen);
  const config = configFor(level);
  const state: SearchState = {
    deadline: config.timeMs > 0 ? Date.now() + config.timeMs : 0,
    nodes: 0,
    quiescence: config.quiescence,
    kingSafety: config.kingSafety,
    mobility: config.mobility,
  };
  try {
    if (level === 'beginner') return beginnerMove(chess, state);
    if (!config.iterative) {
      const result = searchRoot(chess, config.maxDepth, state);
      return result ? moveToAi(result.move) : null;
    }
    let completed: Move | null = null;
    for (let depth = 1; depth <= config.maxDepth; depth += 1) {
      if (Date.now() > state.deadline) break;
      try {
        const result = searchRoot(chess, depth, state);
        if (result) completed = result.move;
      } catch (err) {
        if (err !== TIMEOUT) throw err;
        break;
      }
      if (Date.now() > state.deadline) break;
    }
    if (completed) return moveToAi(completed);
    // Depth 1 never completed (extremely defensive): search a fresh instance —
    // a timed-out search may have left `chess` mid-move.
    const fallback = searchRoot(new Chess(fen), 1, { ...state, deadline: 0 });
    return fallback ? moveToAi(fallback.move) : null;
  } catch (err) {
    if (err === TIMEOUT) {
      const moves = new Chess(fen).moves({ verbose: true });
      const first = moves[0];
      return first ? moveToAi(first) : null;
    }
    throw err;
  }
}
