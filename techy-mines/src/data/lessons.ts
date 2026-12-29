import type { LayoutSpec } from '../engine/mines';
import type { WinCondition } from '../engine/types';

export interface Lesson {
  id: string;
  title: string;
  subtitle: string;
  intro: string;
  hint: string;
  successText: string;
  layout: LayoutSpec;
  goal: WinCondition;
}

export const LESSONS: Lesson[] = [
  {
    id: 'single-flag',
    title: 'The 1–1 flag',
    subtitle: 'Single-cell counting',
    intro:
      'Every neighbouring clue reads 1, and each one touches exactly one hidden tile: the mine in the middle. When a clue’s remaining mines equal its hidden neighbours, flag them all — here, just one.',
    hint: 'Pick any 1 touching the centre tile. It has one hidden neighbour left, so that tile must be the mine.',
    successText: 'Flagged. A clue with one mine left and one hidden neighbour has told you everything.',
    layout: {
      width: 4,
      height: 4,
      mines: [[1, 1]],
      revealed: [
        [0, 0], [0, 1], [0, 2], [0, 3],
        [1, 0], [1, 2], [1, 3],
        [2, 0], [2, 1], [2, 2], [2, 3],
        [3, 0], [3, 1], [3, 2],
      ],
    },
    goal: { type: 'flag-all', targets: [[1, 1]] },
  },
  {
    id: 'single-safe',
    title: 'The safe reveal',
    subtitle: 'Single-cell counting',
    intro:
      'The mine is already flagged. Now find a clue whose number is fully satisfied by its flags — every other hidden neighbour of that clue is guaranteed safe to open. One tile is still hiding; reveal it.',
    hint: 'Look for a revealed 1 whose only adjacent mine is already flagged. Its last hidden neighbour is safe.',
    successText: 'Safe reveal. Satisfied clues clear their whole neighbourhood — that is the opening move of real logic play.',
    layout: {
      width: 4,
      height: 4,
      mines: [[1, 1]],
      flags: [[1, 1]],
      revealed: [
        [0, 0], [0, 1], [0, 2], [0, 3],
        [1, 0], [1, 2], [1, 3],
        [2, 0], [2, 1], [2, 3],
        [3, 0], [3, 1], [3, 2], [3, 3],
      ],
    },
    goal: { type: 'reveal-all', targets: [[2, 2]] },
  },
  {
    id: 'one-two-one',
    title: 'The 1–2–1',
    subtitle: 'The most famous pattern on the board',
    intro:
      'Along the top edge the clues read 1–2–1. The 2 in the middle touches both hidden corners, while each 1 touches only its own corner plus the middle tile. Compare them: mines sit under both corners, and the tiles between them are safe.',
    hint: 'Subtract the left 1 from the 2: one extra mine hides in the remaining tiles the 2 touches. Work the right side the same way.',
    successText: 'Textbook 1–2–1: flags on both corners, safe tiles between them. You will use this pattern hundreds of times.',
    layout: {
      width: 4,
      height: 4,
      mines: [[0, 0], [0, 2]],
      revealed: [
        [1, 0], [1, 1], [1, 2], [1, 3],
        [2, 0], [2, 1], [2, 2], [2, 3],
        [3, 0], [3, 1], [3, 2], [3, 3],
      ],
    },
    goal: { type: 'flag-and-reveal', flags: [[0, 0], [0, 2]], reveals: [[0, 1], [0, 3]] },
  },
  {
    id: 'chord-clear',
    title: 'Chord the satisfied clue',
    subtitle: 'Speed with certainty',
    intro:
      'The centre mine is flagged, so every surrounding 1 is satisfied. Clicking a satisfied number chords: it opens all of its remaining neighbours at once. Chord the top-left 1 to clear the whole pocket.',
    hint: 'Click the revealed 1 at row 2, column 2 — its flagged neighbours already equal its number.',
    successText: 'Chorded. Five tiles opened in one certain click — that is how fast boards fall.',
    layout: {
      width: 5,
      height: 5,
      mines: [[2, 2]],
      flags: [[2, 2]],
      revealed: [
        [1, 1], [1, 2], [1, 3],
        [2, 1], [2, 3],
        [3, 1], [3, 2], [3, 3],
      ],
    },
    goal: { type: 'chord-clear', r: 1, c: 1 },
  },
  {
    id: 'one-two-two-one',
    title: 'The 1–2–2–1 corner',
    subtitle: 'Subset deduction',
    intro:
      'Four clues along the edge read 1–2–2–1, but no single clue is decisive on its own. Compare neighbours: the left 1’s hidden tiles are a subset of the next clue’s. The difference forces a mine under the second tile — then the whole row resolves.',
    hint: 'Compare the leftmost 1 with the 2 beside it: the extra tile the 2 touches must hold the extra mine.',
    successText: 'Subset solved. Comparing two clues’ hidden sets is the deduction that cracks corners and edges.',
    layout: {
      width: 4,
      height: 4,
      mines: [[0, 1], [0, 2]],
      revealed: [
        [1, 0], [1, 1], [1, 2], [1, 3],
        [2, 0], [2, 1], [2, 2], [2, 3],
        [3, 0], [3, 1], [3, 2], [3, 3],
      ],
    },
    goal: { type: 'flag-and-reveal', flags: [[0, 1], [0, 2]], reveals: [[0, 0], [0, 3]] },
  },
];

export const LESSON_IDS: string[] = LESSONS.map((lesson) => lesson.id);
