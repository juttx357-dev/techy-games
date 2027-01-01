import type { BeamColor, Dir, Level, Tile } from '../engine/types';

export const N: Dir = 0;
export const E: Dir = 1;
export const S: Dir = 2;
export const W: Dir = 3;

export const DOT: Tile = { kind: 'empty' };
export const WALL: Tile = { kind: 'wall' };

export function em(dir: Dir, color: BeamColor): Tile {
  return { kind: 'emitter', dir, color };
}
export function mi(orientation: 0 | 1, locked = false): Tile {
  return locked ? { kind: 'mirror', orientation, locked: true } : { kind: 'mirror', orientation };
}
export function sp(orientation: 0 | 1, locked = false): Tile {
  return locked ? { kind: 'splitter', orientation, locked: true } : { kind: 'splitter', orientation };
}
export function tg(color: BeamColor | 'any'): Tile {
  return { kind: 'target', color };
}
export function fi(color: BeamColor): Tile {
  return { kind: 'filter', color };
}

export const LEVELS: Level[] = [
  {
    id: 1,
    name: 'First Bounce',
    tier: 'Intro',
    par: 1,
    solution: { '2,3': 1 },
    grid: [
      [DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [em(E, 'amber'), DOT, DOT, mi(0), DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, tg('amber'), DOT],
    ],
  },
  {
    id: 2,
    name: 'Two Turns',
    tier: 'Intro',
    par: 2,
    solution: { '0,3': 1, '3,3': 0 },
    grid: [
      [em(E, 'amber'), DOT, DOT, mi(0), DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [tg('amber'), DOT, DOT, mi(1), DOT],
      [DOT, DOT, DOT, DOT, DOT],
    ],
  },
  {
    id: 3,
    name: 'Around the Wall',
    tier: 'Intro',
    par: 2,
    solution: { '2,1': 1, '4,1': 0 },
    grid: [
      [DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [em(E, 'sky'), mi(0), WALL, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [tg('sky'), mi(1), DOT, DOT, DOT],
    ],
  },
  {
    id: 4,
    name: 'Zigzag Gallery',
    tier: 'Intro',
    par: 3,
    solution: { '1,0': 0, '1,3': 1, '4,3': 0 },
    grid: [
      [DOT, DOT, DOT, DOT, DOT],
      [mi(1), DOT, DOT, mi(0), DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT],
      [em(N, 'amber'), tg('amber'), DOT, mi(1), DOT],
    ],
  },
  {
    id: 5,
    name: 'Half and Half',
    tier: 'Splitters',
    par: 1,
    solution: { '2,3': 1, '0,0': 1 },
    grid: [
      [mi(1), DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [em(E, 'amber'), DOT, DOT, sp(0), DOT, tg('amber')],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, tg('amber'), DOT, DOT],
    ],
  },
  {
    id: 6,
    name: 'Fork in the Hall',
    tier: 'Splitters',
    par: 1,
    solution: { '3,2': 0 },
    grid: [
      [DOT, DOT, em(S, 'sky'), DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [tg('sky'), DOT, sp(1), DOT, WALL, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [mi(0, true), DOT, tg('any'), DOT, DOT, DOT],
    ],
  },
  {
    id: 7,
    name: 'Double Split',
    tier: 'Splitters',
    par: 2,
    solution: { '2,2': 1, '4,2': 0 },
    grid: [
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [em(E, 'rose'), DOT, sp(0), DOT, DOT, tg('rose')],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [tg('rose'), DOT, sp(1), DOT, DOT, DOT],
      [DOT, DOT, tg('rose'), DOT, DOT, DOT],
    ],
  },
  {
    id: 8,
    name: 'The Long Way',
    tier: 'Splitters',
    par: 2,
    solution: { '2,0': 0, '2,4': 1 },
    grid: [
      [tg('amber'), DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [sp(1), DOT, DOT, DOT, mi(0), DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [em(N, 'amber'), DOT, DOT, DOT, tg('amber'), DOT],
    ],
  },
  {
    id: 9,
    name: 'Sky Through Amber',
    tier: 'Colors & Filters',
    par: 1,
    solution: { '3,2': 1, '5,0': 0 },
    grid: [
      [DOT, DOT, em(S, 'amber'), DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, mi(0), DOT, fi('sky'), tg('sky')],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [mi(0), DOT, DOT, DOT, DOT, DOT],
    ],
  },
  {
    id: 10,
    name: 'Two Colors, One Board',
    tier: 'Colors & Filters',
    par: 2,
    solution: { '0,4': 1, '2,0': 0 },
    grid: [
      [em(E, 'amber'), DOT, DOT, DOT, mi(0), DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [mi(1), DOT, fi('rose'), DOT, DOT, tg('rose')],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT],
      [em(N, 'sky'), DOT, DOT, DOT, tg('amber'), DOT],
    ],
  },
  {
    id: 11,
    name: 'Triple Split',
    tier: 'Colors & Filters',
    par: 2,
    solution: { '3,2': 1, '5,2': 1 },
    grid: [
      [DOT, DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT, DOT],
      [em(E, 'amber'), DOT, sp(0), DOT, fi('rose'), DOT, tg('rose')],
      [DOT, DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, sp(0), DOT, DOT, DOT, tg('amber')],
      [DOT, DOT, tg('amber'), DOT, DOT, DOT, DOT],
    ],
  },
  {
    id: 12,
    name: 'Prism Finale',
    tier: 'Colors & Filters',
    par: 2,
    solution: { '0,3': 1, '2,3': 0, '4,3': 0 },
    grid: [
      [em(E, 'rose'), DOT, DOT, sp(0), DOT, fi('sky'), tg('sky')],
      [DOT, DOT, DOT, DOT, DOT, DOT, DOT],
      [tg('rose'), DOT, DOT, sp(0), DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT, DOT],
      [tg('amber'), fi('amber'), DOT, mi(1), DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT, DOT],
      [DOT, DOT, DOT, DOT, DOT, DOT, DOT],
    ],
  },
];
