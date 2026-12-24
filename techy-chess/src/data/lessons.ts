import type { PieceSymbol, Square } from 'chess.js';
import { parseDrillPlacement } from '../engine/trainerMoves';
import type { DrillBoard } from '../engine/trainerMoves';

/**
 * Deterministic trainer curriculum.
 * - engine 'drill'  -> position is a piece map, moves come from trainerMoves.ts
 *   (isolated pieces, consecutive White moves, no kings required).
 * - engine 'chessjs' -> position is a valid FEN with both kings, full rules.
 */
export type LessonObjective =
  | { type: 'click-square'; targets: Square[] }
  | { type: 'target-square'; targets: Square[] }
  | { type: 'capture-all'; targets: Square[] }
  | { type: 'exact-move'; from: Square; to: Square; promotion?: PieceSymbol }
  | { type: 'escape-check' };

export interface Lesson {
  id: string;
  title: string;
  levelNumber: number;
  engine: 'drill' | 'chessjs';
  position: DrillBoard | string;
  summary: string;
  instruction: string;
  hint: string;
  highlightSquares?: Square[];
  objective: LessonObjective;
}

export const LEVEL_TITLES: Record<number, string> = {
  1: 'The Board & Setup',
  2: 'The Pawn',
  3: 'The Rook',
  4: 'The Bishop',
  5: 'The Knight',
  6: 'The Queen',
  7: 'The King & Special Moves',
  8: 'Check, Checkmate & Stalemate',
};

export const LESSONS: Lesson[] = [
  {
    id: 'board-setup',
    title: 'Files, ranks & the starting squares',
    levelNumber: 1,
    engine: 'drill',
    position: parseDrillPlacement(
      'wRa1 wNb1 wBc1 wQd1 wKe1 wBf1 wNg1 wRh1 wPa2 wPb2 wPc2 wPd2 wPe2 wPf2 wPg2 wPh2 ' +
        'bPa7 bPb7 bPc7 bPd7 bPe7 bPf7 bPg7 bPh7 bRa8 bNb8 bBc8 bQd8 bKe8 bBf8 bNg8 bRh8',
    ),
    summary: 'Files run a–h from left to right; ranks run 1–8 from White’s side. The right-hand corner square is light: “white on right”.',
    instruction: 'Tap h1 (the light corner rook square), then e4 in the centre, then d1 — the square White’s queen starts on.',
    hint: 'Files are the columns a to h. Rank 1 is White’s back rank at the bottom. The queen starts on d1, her own colour.',
    objective: { type: 'click-square', targets: ['h1', 'e4', 'd1'] },
  },
  {
    id: 'pawn-forward',
    title: 'The pawn steps forward',
    levelNumber: 2,
    engine: 'drill',
    position: parseDrillPlacement('wPe2'),
    summary: 'Pawns move straight forward one square at a time (White towards rank 8).',
    instruction: 'Select the pawn on e2 and move it one square forward to e3.',
    hint: 'Pawns never move backwards or sideways. Tap the pawn, then tap the square directly in front of it.',
    objective: { type: 'target-square', targets: ['e3'] },
  },
  {
    id: 'pawn-two-squares',
    title: 'The pawn’s opening two-square move',
    levelNumber: 2,
    engine: 'drill',
    position: parseDrillPlacement('wPe2'),
    summary: 'From its starting rank, a pawn may advance two squares in one move.',
    instruction: 'From e2, advance the pawn two squares to e4.',
    hint: 'The two-square option is only available on the pawn’s very first move, from rank 2 for White.',
    objective: { type: 'target-square', targets: ['e4'] },
  },
  {
    id: 'pawn-captures',
    title: 'Pawns capture diagonally',
    levelNumber: 2,
    engine: 'drill',
    position: parseDrillPlacement('wPe4 bPd5 bPc6'),
    summary: 'Pawns capture one square diagonally forward — never straight ahead.',
    instruction: 'Capture the pawn on d5, then keep going and capture the pawn on c6.',
    hint: 'From e4 the pawn captures diagonally forward. After landing on d5, capture diagonally again to c6.',
    objective: { type: 'capture-all', targets: ['d5', 'c6'] },
  },
  {
    id: 'pawn-promotion',
    title: 'Promotion: reaching the far rank',
    levelNumber: 2,
    engine: 'chessjs',
    position: '8/4P3/8/8/8/8/8/4K2k w - - 0 1',
    summary: 'A pawn that reaches the last rank promotes — usually to a queen.',
    instruction: 'Move the pawn from e7 to e8 and promote it to a queen.',
    hint: 'Choose the queen in the promotion chooser — she is almost always the strongest choice.',
    highlightSquares: ['e7', 'e8'],
    objective: { type: 'exact-move', from: 'e7', to: 'e8', promotion: 'q' },
  },
  {
    id: 'rook-captures',
    title: 'The rook travels in straight lines',
    levelNumber: 3,
    engine: 'drill',
    position: parseDrillPlacement('wRd4 bPd6 bPa6 bPa2'),
    summary: 'Rooks move any distance along ranks and files, but never diagonally or over pieces.',
    instruction: 'Capture on d6, then turn left and capture on a6, then drop down to capture on a2.',
    hint: 'Follow the file up to d6, then the rank left to a6, then the file down to a2.',
    objective: { type: 'capture-all', targets: ['d6', 'a6', 'a2'] },
  },
  {
    id: 'rook-blocked',
    title: 'Rooks cannot jump',
    levelNumber: 3,
    engine: 'drill',
    position: parseDrillPlacement('wRd4 bPf4 bPf7'),
    summary: 'A piece on the rook’s path blocks it — the rook must stop there (capturing it) rather than leap over.',
    instruction: 'Capture the pawn blocking the rank on f4, then capture the pawn at the top of that file on f7.',
    hint: 'The rook on d4 slides right only as far as f4. From f4 it can climb the file to f7.',
    objective: { type: 'capture-all', targets: ['f4', 'f7'] },
  },
  {
    id: 'bishop-diagonals',
    title: 'The bishop owns the diagonals',
    levelNumber: 4,
    engine: 'drill',
    position: parseDrillPlacement('wBd4 bPf6 bPh8'),
    summary: 'Bishops move any distance diagonally and stay forever on the colour they start on.',
    instruction: 'Capture on f6, then continue along the same diagonal to capture on h8.',
    hint: 'From d4 the diagonal runs d4–e5–f6–g7–h8. This bishop lives on dark squares for the whole game.',
    objective: { type: 'capture-all', targets: ['f6', 'h8'] },
  },
  {
    id: 'bishop-target',
    title: 'One colour, for life',
    levelNumber: 4,
    engine: 'drill',
    position: parseDrillPlacement('wBc1'),
    summary: 'A light-squared bishop can never reach a dark square, and vice versa.',
    instruction: 'Move the bishop from c1 diagonally to f4.',
    hint: 'The squares c1–d2–e3–f4 form one diagonal. Squares off this diagonal are — correctly — not offered.',
    objective: { type: 'target-square', targets: ['f4'] },
  },
  {
    id: 'knight-jumps',
    title: 'The knight jumps in an L',
    levelNumber: 5,
    engine: 'drill',
    position: parseDrillPlacement('wNe4 wPd5 wPf5 wPd4 wPf4 bPf6 bPh7 bPf8'),
    summary: 'Knights move two squares in one direction and one to the side — and they jump over any pieces in between.',
    instruction: 'Jump over the ring of pawns to capture on f6, then hop to h7, then to f8.',
    hint: 'From e4 a knight reaches f6 even though pawns surround it. Each landing square is an L away from the last.',
    objective: { type: 'capture-all', targets: ['f6', 'h7', 'f8'] },
  },
  {
    id: 'knight-target',
    title: 'Landing spots of the knight',
    levelNumber: 5,
    engine: 'drill',
    position: parseDrillPlacement('wNg5 wPf4 wPh4'),
    summary: 'Pieces standing next to a knight do not block it at all.',
    instruction: 'Leap the knight from g5 back to e4.',
    hint: 'Two left and one down from g5 is e4. The pawns beside the knight are simply jumped over.',
    objective: { type: 'target-square', targets: ['e4'] },
  },
  {
    id: 'queen-captures',
    title: 'The queen: rook + bishop',
    levelNumber: 6,
    engine: 'drill',
    position: parseDrillPlacement('wQd4 bPd7 bPh7 bPh3 wPe5'),
    summary: 'The queen combines the rook’s straight lines with the bishop’s diagonals — but still cannot jump.',
    instruction: 'Capture up the file on d7, across the rank on h7, then down the file to h3.',
    hint: 'The own pawn on e5 closes the diagonal. Go straight up, straight across, then straight down.',
    objective: { type: 'capture-all', targets: ['d7', 'h7', 'h3'] },
  },
  {
    id: 'queen-target',
    title: 'Long diagonals',
    levelNumber: 6,
    engine: 'drill',
    position: parseDrillPlacement('wQd1'),
    summary: 'On an open board the queen can cross the board in a single move.',
    instruction: 'Move the queen from d1 diagonally all the way to h5.',
    hint: 'Trace the diagonal d1–e2–f3–g4–h5 — the queen covers it in one move.',
    objective: { type: 'target-square', targets: ['h5'] },
  },
  {
    id: 'king-one-square',
    title: 'The king moves one square',
    levelNumber: 7,
    engine: 'chessjs',
    position: '4k3/8/8/8/8/8/8/4K3 w - - 0 1',
    summary: 'The king may step one square in any direction — and must protect itself above all.',
    instruction: 'Move the white king one square forward, from e1 to e2. No further — the dots show every step the king may take.',
    hint: 'The king is the slowest piece: exactly one square, in any of the eight directions.',
    objective: { type: 'exact-move', from: 'e1', to: 'e2' },
  },
  {
    id: 'castling-kingside',
    title: 'Castling kingside (O-O)',
    levelNumber: 7,
    engine: 'chessjs',
    position: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',
    summary: 'Castling tucks the king behind its pawns and brings the rook towards the centre, in a single move.',
    instruction: 'Castle kingside: move the king from e1 to g1 — the rook on h1 hops over to f1 by itself.',
    hint: '“Short” castling is written O-O. The king moves two squares towards the rook; chess.js moves the rook for you.',
    objective: { type: 'exact-move', from: 'e1', to: 'g1' },
  },
  {
    id: 'castling-queenside',
    title: 'Castling queenside (O-O-O)',
    levelNumber: 7,
    engine: 'chessjs',
    position: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',
    summary: 'Queenside castling lands the king on c1 and the rook on d1.',
    instruction: 'Castle queenside: move the king from e1 to c1.',
    hint: '“Long” castling is O-O-O. The king travels e1 → d1 → c1 while the a1 rook jumps to d1.',
    objective: { type: 'exact-move', from: 'e1', to: 'c1' },
  },
  {
    id: 'en-passant',
    title: 'En passant: the pawn that passed by',
    levelNumber: 7,
    engine: 'chessjs',
    position: 'rnbqkbnr/ppp1p1pp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2',
    summary: 'If an enemy pawn advances two squares past your pawn, you may capture it as if it had moved only one.',
    instruction: 'The black pawn has just swept from d7 to d5, passing your pawn on e5. Capture it en passant: e5 to d6.',
    hint: 'The destination d6 is empty — en passant captures “in passing”, removing the pawn on d5 from beside you.',
    highlightSquares: ['e5', 'd6', 'd5'],
    objective: { type: 'exact-move', from: 'e5', to: 'd6' },
  },
  {
    id: 'escape-check',
    title: 'King in check: move, block, or capture',
    levelNumber: 8,
    engine: 'chessjs',
    position: '4r2k/8/8/8/8/8/R7/4K3 w - - 0 1',
    summary: 'Check must be answered at once: step away, interpose a piece, or capture the attacker.',
    instruction: 'Your king on e1 is in check from the rook on e8. Get out of check — move the king, block with the rook, or capture.',
    hint: 'The rook on a2 can block on e2, or the king can step aside to d1, f1, d2 or f2. Any legal move resolves the check.',
    highlightSquares: ['e1'],
    objective: { type: 'escape-check' },
  },
  {
    id: 'mate-in-one',
    title: 'Checkmate in one (Qxf7#)',
    levelNumber: 8,
    engine: 'chessjs',
    position: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNBQKBNR w KQkq - 4 4',
    summary: 'Checkmate: the king is in check with no escape — the game ends immediately.',
    instruction: 'White to move and mate. Play Qxf7 — queen from h5 captures the pawn on f7.',
    hint: 'The queen on h5 aims at f7, defended by the bishop on c4. The black king has no safe square.',
    highlightSquares: ['h5', 'f7'],
    objective: { type: 'exact-move', from: 'h5', to: 'f7' },
  },
  {
    id: 'stalemate-move',
    title: 'Stalemate: no move, but not in check',
    levelNumber: 8,
    engine: 'chessjs',
    position: 'k7/8/8/1Q6/8/8/8/4K3 w - - 0 1',
    summary: 'If the side to move has no legal move and is not in check, the game is a draw — stalemate.',
    instruction: 'Move the queen so that the black king on a8 has no legal move, yet is not in check: Qb6.',
    hint: 'From b6 the queen covers a7, b7 and b8 without checking a8 itself. Black to move would be stalemated.',
    highlightSquares: ['a8'],
    objective: { type: 'exact-move', from: 'b5', to: 'b6' },
  },
];
