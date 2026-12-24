import type { Color, PieceSymbol } from 'chess.js';

/**
 * Lightweight move generator for isolated-piece trainer drills.
 * chess.js must not be used here: it requires both kings and flips the turn
 * after every move, which breaks drills where one white piece moves repeatedly.
 */

export interface DrillPiece {
  type: PieceSymbol;
  color: Color;
}

export type DrillBoard = Record<string, DrillPiece>;

export interface DrillMove {
  to: string;
  isCapture: boolean;
  isPromotion: boolean;
}

export function squareToXY(square: string): { x: number; y: number } {
  return { x: square.charCodeAt(0) - 97, y: square.charCodeAt(1) - 49 };
}

export function xyToSquare(x: number, y: number): string {
  return `${String.fromCharCode(97 + x)}${y + 1}`;
}

const KNIGHT_JUMPS: ReadonlyArray<readonly [number, number]> = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];
const KING_STEPS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1],
  [0, 1], [1, -1], [1, 0], [1, 1],
];
const DIAGONALS: ReadonlyArray<readonly [number, number]> = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const STRAIGHTS: ReadonlyArray<readonly [number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function inside(x: number, y: number): boolean {
  return x >= 0 && x < 8 && y >= 0 && y < 8;
}

export function generateDrillMoves(board: DrillBoard, from: string): DrillMove[] {
  const piece = board[from];
  if (!piece) return [];
  const { x, y } = squareToXY(from);
  const moves: DrillMove[] = [];

  const pushStep = (tx: number, ty: number): boolean => {
    if (!inside(tx, ty)) return false;
    const targetSquare = xyToSquare(tx, ty);
    const target = board[targetSquare];
    if (target && target.color === piece.color) return false;
    moves.push({
      to: targetSquare,
      isCapture: Boolean(target),
      isPromotion: piece.type === 'p' && (ty === 7 || ty === 0),
    });
    return !target;
  };

  const slide = (dirs: ReadonlyArray<readonly [number, number]>): void => {
    for (const [dx, dy] of dirs) {
      let tx = x + dx;
      let ty = y + dy;
      while (pushStep(tx, ty)) {
        tx += dx;
        ty += dy;
      }
    }
  };

  switch (piece.type) {
    case 'p': {
      const dir = piece.color === 'w' ? 1 : -1;
      const startRank = piece.color === 'w' ? 1 : 6;
      const one = xyToSquare(x, y + dir);
      if (inside(x, y + dir) && !board[one]) {
        moves.push({ to: one, isCapture: false, isPromotion: y + dir === 7 || y + dir === 0 });
        const two = xyToSquare(x, y + dir * 2);
        if (y === startRank && inside(x, y + dir * 2) && !board[two]) {
          moves.push({ to: two, isCapture: false, isPromotion: false });
        }
      }
      for (const dx of [-1, 1]) {
        const tx = x + dx;
        const ty = y + dir;
        if (!inside(tx, ty)) continue;
        const targetSquare = xyToSquare(tx, ty);
        const target = board[targetSquare];
        if (target && target.color !== piece.color) {
          moves.push({ to: targetSquare, isCapture: true, isPromotion: ty === 7 || ty === 0 });
        }
      }
      break;
    }
    case 'n':
      for (const [dx, dy] of KNIGHT_JUMPS) pushStep(x + dx, y + dy);
      break;
    case 'k':
      for (const [dx, dy] of KING_STEPS) pushStep(x + dx, y + dy);
      break;
    case 'b':
      slide(DIAGONALS);
      break;
    case 'r':
      slide(STRAIGHTS);
      break;
    case 'q':
      slide(DIAGONALS);
      slide(STRAIGHTS);
      break;
  }
  return moves;
}

export function applyDrillMove(
  board: DrillBoard,
  from: string,
  to: string,
  promotion?: PieceSymbol,
): DrillBoard {
  const piece = board[from];
  if (!piece) return board;
  const next: DrillBoard = { ...board };
  delete next[from];
  const reachesLastRank = piece.type === 'p' && (to[1] === '8' || to[1] === '1');
  next[to] = reachesLastRank && promotion ? { type: promotion, color: piece.color } : piece;
  return next;
}

/** Build a drill board from a compact placement string like "wQd4 bPe6 wKe1". */
export function parseDrillPlacement(placement: string): DrillBoard {
  const board: DrillBoard = {};
  for (const token of placement.trim().split(/\s+/).filter(Boolean)) {
    const color = token[0] as Color | undefined;
    // Placement strings use FEN-style uppercase piece letters ("wPe2", "bPd5");
    // chess.js PieceSymbol is lowercase, so normalise here.
    const type = token[1]?.toLowerCase() as PieceSymbol | undefined;
    const square = token.slice(2);
    if ((color === 'w' || color === 'b') && type && square.length === 2) {
      board[square] = { type, color };
    }
  }
  return board;
}
