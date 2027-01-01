import type { Lesson } from '../engine/types';
import { DOT, E, WALL, em, fi, mi, sp, tg } from './levels';

export const LESSONS: Lesson[] = [
  {
    id: 'mirrors-45',
    title: '45° Mirrors',
    subtitle: 'The bounce',
    intro:
      'The amber beam runs east and exits the top of the board. Tap the frosted mirror to spin it 90° so the beam turns south, straight into the crystal below.',
    hint: 'The mirror needs to catch an eastbound beam and send it south — that is the backslash orientation.',
    successText: 'Bounced. One mirror, one clean turn — that is the whole grammar of this game.',
    par: 1,
    solution: { '1,3': 1 },
    grid: [
      [DOT, DOT, DOT, DOT],
      [em(E, 'amber'), DOT, DOT, mi(0)],
      [DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, tg('amber')],
    ],
  },
  {
    id: 'around-the-wall',
    title: 'Around the Wall',
    subtitle: 'Two turns, one obstacle',
    intro:
      'A solid wall blocks the direct row. Turn the beam south before the wall, then west along the bottom edge, into the sky crystal in the corner.',
    hint: 'First mirror: east becomes south. Second mirror at the bottom: south becomes west.',
    successText: 'Around it goes. Walls are just mirrors you have to route around — plan the whole path first.',
    par: 2,
    solution: { '1,1': 1, '4,1': 0 },
    grid: [
      [DOT, DOT, DOT, DOT, DOT],
      [em(E, 'sky'), mi(0), WALL, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [tg('sky'), mi(1), DOT, DOT, DOT],
    ],
  },
  {
    id: 'beam-splitters',
    title: 'Beam Splitters',
    subtitle: 'One beam, two crystals',
    intro:
      'A half-silvered splitter lets half the beam pass straight through while reflecting the other half — same diagonal rule as a mirror. Orient it so one beam lights both rose crystals at once.',
    hint: 'Straight through wins the right-hand crystal; the reflected copy must turn south to the bottom one.',
    successText: 'Split perfectly. One emitter, two lit crystals — splitters are how single beams testify in stereo.',
    par: 1,
    solution: { '2,2': 1 },
    grid: [
      [DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [em(E, 'rose'), DOT, sp(0), DOT, tg('rose')],
      [DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, tg('rose'), DOT, DOT],
    ],
  },
  {
    id: 'color-filters',
    title: 'Color Filters',
    subtitle: 'Recolour the beam',
    intro:
      'The sky crystal will not answer to amber. Pass the beam through the sky filter to recolour it, then turn it south with the mirror into the crystal.',
    hint: 'Filter first, mirror second: the beam leaves the mirror already sky-blue.',
    successText: 'Recoloured and delivered. Filters rewrite the beam’s colour — match the crystal or nothing lights.',
    par: 1,
    solution: { '1,4': 1 },
    grid: [
      [DOT, DOT, DOT, DOT, DOT],
      [em(E, 'amber'), DOT, fi('sky'), DOT, mi(0)],
      [DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, tg('sky')],
    ],
  },
];

export const LESSON_IDS: string[] = LESSONS.map((lesson) => lesson.id);
