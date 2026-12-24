import type { Color, PieceSymbol } from 'chess.js';
import wP from '../assets/pieces/wP.svg';
import wN from '../assets/pieces/wN.svg';
import wB from '../assets/pieces/wB.svg';
import wR from '../assets/pieces/wR.svg';
import wQ from '../assets/pieces/wQ.svg';
import wK from '../assets/pieces/wK.svg';
import bP from '../assets/pieces/bP.svg';
import bN from '../assets/pieces/bN.svg';
import bB from '../assets/pieces/bB.svg';
import bR from '../assets/pieces/bR.svg';
import bQ from '../assets/pieces/bQ.svg';
import bK from '../assets/pieces/bK.svg';
import type { DrillPiece } from '../engine/trainerMoves';
import styles from './Piece.module.css';

/** Real cburnett (Staunton) vector pieces, bundled locally — never Unicode glyphs. */
export const PIECE_ASSETS: Record<string, string> = {
  wP, wN, wB, wR, wQ, wK,
  bP, bN, bB, bR, bQ, bK,
};

export function pieceAsset(piece: DrillPiece): string {
  // Asset files are named in cburnett style: colour + UPPERCASE piece letter.
  return PIECE_ASSETS[`${piece.color}${piece.type.toUpperCase()}`] ?? wP;
}

export function pieceName(piece: DrillPiece): string {
  const names: Record<PieceSymbol, string> = {
    p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king',
  };
  return `${piece.color === 'w' ? 'white' : 'black'} ${names[piece.type]}`;
}

export function pieceColorLetter(piece: DrillPiece): Color {
  return piece.color;
}

interface PieceProps {
  piece: DrillPiece;
}

export default function Piece({ piece }: PieceProps) {
  return (
    <img
      className={styles.img}
      src={pieceAsset(piece)}
      alt=""
      draggable={false}
      aria-hidden="true"
    />
  );
}
