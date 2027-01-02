import type { LayoutSpec } from '../engine/gravityFour';
import type { Variant, WinCondition } from '../engine/types';

export interface Lesson {
  id: string;
  title: string;
  subtitle: string;
  intro: string;
  hint: string;
  successText: string;
  layout: LayoutSpec;
  variant: Variant;
  goal: WinCondition;
}

export const LESSONS: Lesson[] = [
  {
    id: 'take-the-win',
    title: 'Take the win',
    subtitle: 'Three in the bottom row',
    intro:
      'P1 owns three discs across the bottom row with open cells on both ends. Either end completes four horizontally — always scan for your own completable line before anything else, even defence.',
    hint: 'Count the bottom row left to right: open cell, three P1 discs, open cell. Either end works.',
    successText: 'Four in a row. The simplest lesson in the game, and the one players forget under pressure.',
    layout: {
      rows: [
        '.......',
        '.......',
        '.......',
        '.......',
        '.......',
        '.111...',
      ],
      nextTurn: 1,
      mode: 'classic',
    },
    variant: 'classic',
    goal: { type: 'win-in-one' },
  },
  {
    id: 'block-the-threat',
    title: 'Block the horizontal',
    subtitle: 'Answer their three',
    intro:
      'P2 has three discs across the bottom row with column 4 wide open. You have no immediate win of your own, so the only move that matters is landing in column 4 to sit on their completion cell.',
    hint: 'Park a disc on the empty cell that would complete their row: column 4, bottom row.',
    successText: 'Blocked. Their row is dead and the game lives on.',
    layout: {
      rows: [
        '.......',
        '.......',
        '.......',
        '.......',
        '.......',
        '.2221..',
      ],
      nextTurn: 1,
      mode: 'classic',
    },
    variant: 'classic',
    goal: { type: 'block-threat' },
  },
  {
    id: 'build-the-fork',
    title: 'Build the fork',
    subtitle: 'Two threats, one move',
    intro:
      'Drop in the centre column. Your disc joins the bottom row to complete three, lands beside your supported disc, and leaves two winning cells open at once — P2 can only block one of them.',
    hint: 'Column 4 completes the bottom three and pairs horizontally on the row above — two threats, one defender.',
    successText: 'Fork built. Two winning threats, one defender — the classic way Connect 4 games are lost.',
    layout: {
      rows: [
        '.......',
        '.......',
        '.......',
        '.......',
        '..12...',
        '11212..',
      ],
      nextTurn: 1,
      mode: 'classic',
    },
    variant: 'classic',
    goal: { type: 'exact-move', move: { kind: 'drop', col: 3 } },
  },
  {
    id: 'vertical-stack',
    title: 'Stack the vertical',
    subtitle: 'Four tall',
    intro:
      'Three P1 discs are stacked in column 1. One more drop on top of the pile makes a vertical four — the most predictable win in the game, and the one opponents most often forget to respect.',
    hint: 'Count the column from the bottom: three P1 discs. The fourth lands above them all.',
    successText: 'Vertical four. Simple, tall, and completely decisive.',
    layout: {
      rows: [
        '.......',
        '.......',
        '.......',
        '1......',
        '12.....',
        '12.....',
      ],
      nextTurn: 1,
      mode: 'classic',
    },
    variant: 'classic',
    goal: { type: 'exact-move', move: { kind: 'drop', col: 0 } },
  },
  {
    id: 'pop-out-win',
    title: 'Pop out the winner',
    subtitle: 'Pop Out turns the board inside out',
    intro:
      'Column 4 is stacked P2, P2, P1, P1 from the bottom up, with your disc at the base. Pop column 4: your top disc falls two rows and completes four across the second row — before P2’s falling discs can matter, because the mover wins ties.',
    hint: 'Your disc sits second from the top of column 4. Remove the base and it drops into the row you need.',
    successText: 'Popped and won. In Pop Out, pulling the rug out from under a stack can be the winning move itself.',
    layout: {
      rows: [
        '.......',
        '.......',
        '.......',
        '...1...',
        '1112...',
        '2221...',
      ],
      nextTurn: 1,
      mode: 'popout',
    },
    variant: 'popout',
    goal: { type: 'pop-out-win' },
  },
];

export const LESSON_IDS: string[] = LESSONS.map((lesson) => lesson.id);
