import { Chess } from 'chess.js';
import type { Color, PieceSymbol } from 'chess.js';

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

/** Piece-square tables written rank 8 -> rank 1 for White. Black mirrors vertically. */
const PST: Record<Exclude<PieceSymbol, 'k'>, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
};

const KING_PST: number[] = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
];

type BoardSquare = { square: string; type: PieceSymbol; color: Color } | null;

function pstIndex(row: number, col: number, color: Color): number {
  return color === 'w' ? row * 8 + col : (7 - row) * 8 + col;
}

/** Pseudo-mobility: reachable squares for non-pawn pieces (ignores pins). Cheap and stable. */
function pseudoMobility(board: BoardSquare[][], row: number, col: number, piece: { type: PieceSymbol; color: Color }): number {
  let count = 0;
  const inside = (r: number, c: number): boolean => r >= 0 && r < 8 && c >= 0 && c < 8;
  const step = (dr: number, dc: number, slides: boolean): void => {
    let r = row + dr;
    let c = col + dc;
    while (inside(r, c)) {
      const target = board[r]?.[c] ?? null;
      if (!target) {
        count += 1;
      } else {
        if (target.color !== piece.color) count += 1;
        break;
      }
      if (!slides) break;
      r += dr;
      c += dc;
    }
  };
  if (piece.type === 'n') {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]] as const) step(dr, dc, false);
  } else if (piece.type === 'b' || piece.type === 'q') {
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) step(dr, dc, true);
  }
  if (piece.type === 'r' || piece.type === 'q') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) step(dr, dc, true);
  }
  return count;
}

/** Pawn-shield bonus around each king (king-safety weighting for the Master level). */
function kingSafety(board: BoardSquare[][], row: number, col: number, color: Color): number {
  let bonus = 0;
  // White king shields sit one/two ranks above it (higher rank number = smaller row index).
  const rowsToCheck = color === 'w' ? [row - 1, row - 2] : [row + 1, row + 2];
  for (const r of rowsToCheck) {
    if (r < 0 || r > 7) continue;
    for (const c of [col - 1, col, col + 1]) {
      if (c < 0 || c > 7) continue;
      const p = board[r]?.[c] ?? null;
      if (p && p.type === 'p' && p.color === color) bonus += 8;
    }
  }
  return bonus;
}

/**
 * Static evaluation from White's perspective (centipawns):
 * material + piece-square tables + mobility + king pawn shield.
 */
export function evaluateWhite(
  chess: Chess,
  options?: { kingSafety?: boolean; mobility?: boolean },
): number {
  const board = chess.board();
  let score = 0;
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = board[row]?.[col] ?? null;
      if (!piece) continue;
      const sign = piece.color === 'w' ? 1 : -1;
      const table = piece.type === 'k' ? KING_PST : PST[piece.type];
      const pst = table[pstIndex(row, col, piece.color)] ?? 0;
      let value = PIECE_VALUES[piece.type] + pst;
      if (options?.mobility && piece.type !== 'p' && piece.type !== 'k') {
        value += pseudoMobility(board, row, col, piece) * 3;
      }
      if (options?.kingSafety && piece.type === 'k') {
        value += kingSafety(board, row, col, piece.color);
      }
      score += sign * value;
    }
  }
  return score;
}
