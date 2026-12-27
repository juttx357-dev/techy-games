import type { DrillGoal, Player } from '../engine/types';

export interface LessonSetup {
  cells: string;
  nextTurn: Player;
}

export interface Lesson {
  id: string;
  title: string;
  subtitle: string;
  intro: string;
  hint: string;
  successText: string;
  setup: LessonSetup;
  goal: DrillGoal;
}

export const LESSONS: Lesson[] = [
  {
    id: 'take-the-centre',
    title: 'Take the centre first',
    subtitle: 'Opening theory',
    intro:
      'Every winning line that matters runs through the middle, and the centre cell touches four lines at once. On an empty board, X should always open in the centre.',
    hint: 'Count the lines through each cell: the centre touches four of the eight. Play cell 5.',
    successText: 'Centre claimed — every line through the middle is now yours to threaten.',
    setup: { cells: '.........', nextTurn: 'X' },
    goal: { type: 'exact-move', cell: 4 },
  },
  {
    id: 'take-the-win',
    title: 'Take the win',
    subtitle: 'Finish the row',
    intro:
      'You are X with two in the top row. O is threatening below, but a win this move beats a block next move — always scan for your own three-in-a-row first.',
    hint: 'Top row: cells 1 and 2 are yours. Cell 3 completes it.',
    successText: 'Three in a row — game won on the spot. Always check for your own win first.',
    setup: { cells: 'XX.OO....', nextTurn: 'X' },
    goal: { type: 'winning-move' },
  },
  {
    id: 'block-the-threat',
    title: 'Block the threat',
    subtitle: 'Answer their two-in-a-row',
    intro:
      'O has two in the top row and you have no win of your own. If you do not block cell 3 right now, O completes the row next move and the game is over.',
    hint: 'Find O’s two-in-a-row and occupy the empty cell that completes it: cell 3.',
    successText: 'Blocked. O’s row is dead and the game goes on.',
    setup: { cells: 'OO..X....', nextTurn: 'X' },
    goal: { type: 'blocking-move' },
  },
  {
    id: 'fork-and-block',
    title: 'Block with a fork',
    subtitle: 'One move, two threats',
    intro:
      'O threatens the anti-diagonal (cells 3–5–7). The block at cell 7 also turns your two corners into a fork: column 1 and the bottom row both threaten at once, and O can only stop one.',
    hint: 'Cell 7 blocks the diagonal and pairs with both of your corners to make two threats.',
    successText: 'A fork — two threats, one move. O cannot block both, so this wins.',
    setup: { cells: 'X.O.O...X', nextTurn: 'X' },
    goal: { type: 'exact-move', cell: 6 },
  },
  {
    id: 'win-the-diagonal',
    title: 'Close the diagonal',
    subtitle: 'Reading the long line',
    intro:
      'You own the top-left corner and the centre. The main diagonal needs only its last cell — spot that the bottom-right completes three and ends the game.',
    hint: 'Cells 1, 5 and 9 form a diagonal. Cell 9 is the missing piece.',
    successText: 'Diagonal complete — that is the game. Corners plus centre is the classic winning spine.',
    setup: { cells: 'X.O.X.O..', nextTurn: 'X' },
    goal: { type: 'winning-move' },
  },
];

export const LESSON_IDS: string[] = LESSONS.map((lesson) => lesson.id);
