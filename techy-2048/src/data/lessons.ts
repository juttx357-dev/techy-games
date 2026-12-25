import type { Direction } from '../engine/types';

export type WinCondition =
  | { type: 'reach-value'; target: number; maxMoves?: number; forbiddenDirs?: Direction[] }
  | { type: 'survive-moves'; moves: number; forbiddenDirs?: Direction[]; anchorCorner?: 'br' }
  | { type: 'row-descending'; row: number; values: number[] }
  | { type: 'fill-row-then-merge'; row: number; target: number };

export interface Lesson {
  id: string;
  title: string;
  levelNumber: number;
  /** Row-major preset board, 0 = empty. Trainer boards never spawn new tiles. */
  position: number[];
  summary: string;
  instruction: string;
  hint: string;
  winCondition: WinCondition;
}

export const LESSONS: Lesson[] = [
  {
    id: 'corner-locking',
    title: 'Corner Locking',
    levelNumber: 1,
    position: [
      0, 0, 0, 0,
      0, 0, 0, 32,
      0, 0, 64, 32,
      64, 64, 32, 128,
    ],
    summary:
      'Your biggest tile lives in the bottom-right corner. Every move either slides it into that corner or leaves it there — never up, never left.',
    instruction:
      'Use only Down and Right. Make 4 moves in a row while the 128 stays locked in the bottom-right corner. A merge chain along the bottom and right edges does the trick — try Right first.',
    hint: 'Right merges the two 64s on the bottom row. Then Down merges the 32s in the right column, Right merges the 64s in row 3, and a final Down merges the two 128s into the corner.',
    winCondition: { type: 'survive-moves', moves: 4, anchorCorner: 'br', forbiddenDirs: ['up', 'left'] },
  },
  {
    id: 'snake-pattern',
    title: 'The Snake Pattern',
    levelNumber: 2,
    position: [
      2, 0, 0, 0,
      0, 4, 0, 0,
      0, 0, 0, 16,
      128, 64, 32, 0,
    ],
    summary:
      'Pros keep decreasing tiles along the bottom row — largest in the corner, each next tile smaller — so merges never trap a big tile behind a small one.',
    instruction: 'Complete the snake: make the bottom row read 128, 64, 32, 16 from left to right. The 16 is waiting just above its empty corner slot.',
    hint: 'Slide Down. The 16 drops into the empty bottom-right cell, and the small decoy tiles land safely above the finished row.',
    winCondition: { type: 'row-descending', row: 3, values: [128, 64, 32, 16] },
  },
  {
    id: 'never-break-wall',
    title: 'Never Break the Wall',
    levelNumber: 3,
    position: [
      0, 0, 0, 0,
      0, 0, 0, 0,
      64, 16, 4, 2,
      64, 32, 8, 2,
    ],
    summary:
      'Pressing Up shatters your bottom-row structure: tiles merge upward and the corner can never be recovered cleanly. Discipline means working only Down, Left and Right.',
    instruction: 'Merge your way to a 128 tile — without ever pressing Up. The two 64s in the left column are already stacked and waiting.',
    hint: 'Slide Down: the stacked 64s merge into 128 in the corner, and the paired 2s merge too. Up is the only forbidden move.',
    winCondition: { type: 'reach-value', target: 128, forbiddenDirs: ['up'] },
  },
  {
    id: 'full-row-discipline',
    title: 'Full-Row Discipline',
    levelNumber: 4,
    position: [
      0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 16,
      64, 64, 32, 0,
    ],
    summary:
      'Sliding sideways with a gap in your anchor row wastes the setup. Fill the row completely first — only then does a sideways slide merge everything it should.',
    instruction:
      'First fill the empty bottom-right cell (the 16 above it is headed there). Only once the bottom row is completely full, slide sideways to merge the two 64s into a 128.',
    hint: 'Step 1: Down — the 16 drops in and the row is full. Step 2: slide sideways — the two 64s finally merge into 128.',
    winCondition: { type: 'fill-row-then-merge', row: 3, target: 128 },
  },
  {
    id: 'chain-merge-finale',
    title: 'Chain Merge Finale',
    levelNumber: 5,
    position: [
      0, 0, 0, 0,
      128, 0, 0, 0,
      0, 0, 0, 0,
      64, 64, 0, 128,
    ],
    summary:
      'Real 2048 wins are chains: one merge sets up the next. Each slide should create the pair the following slide consumes.',
    instruction: 'Create a 256 tile in at most 4 moves. Think three moves ahead: drop, merge the bottom pair, then bring the two 128s together.',
    hint: 'Down drops the lone 128 beside the bottom row. Right merges the 64s into a second 128 in the corner column. Down again merges the two 128s into 256.',
    winCondition: { type: 'reach-value', target: 256, maxMoves: 4 },
  },
];
