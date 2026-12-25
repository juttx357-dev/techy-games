/**
 * Durable regression checks for the 2048 engine + trainer lessons.
 * Run with: npm run verify   (bundles with the esbuild that ships with Vite)
 */
import { LESSONS } from '../src/data/lessons';
import {
  canMove, cloneTiles, gridValues, highestTile, initialTiles, slideBoard, spawnTile,
} from '../src/engine/game2048';
import { Mulberry32 } from '../src/engine/prng';
import type { Direction, Tile } from '../src/engine/types';

let failures = 0;
function check(name: string, cond: boolean, extra = ''): void {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`);
  if (!cond) failures += 1;
}

function tilesFromPosition(position: number[]): Tile[] {
  const tiles: Tile[] = [];
  let id = 1;
  position.forEach((value, idx) => {
    if (value > 0) tiles.push({ id: id++, row: Math.floor(idx / 4), col: idx % 4, value, isNew: false, justMerged: false });
  });
  return tiles;
}

function isWin(prev: Tile[], next: Tile[], movesMade: number, lesson: (typeof LESSONS)[number]): boolean {
  const wc = lesson.winCondition;
  const grid = gridValues(next, 4);
  switch (wc.type) {
    case 'reach-value':
      return highestTile(next) >= wc.target && (wc.maxMoves === undefined || movesMade <= wc.maxMoves);
    case 'survive-moves': {
      if (movesMade < wc.moves) return false;
      const max = highestTile(next);
      return next.some((t) => t.value === max && t.row === 3 && t.col === 3);
    }
    case 'row-descending': {
      const row = grid[wc.row] as number[];
      return row.length === wc.values.length && row.every((v, i) => v === wc.values[i]);
    }
    case 'fill-row-then-merge': {
      const prevRow = gridValues(prev, 4)[wc.row] as number[];
      const nextRow = grid[wc.row] as number[];
      return prevRow.every((v) => v > 0) && nextRow.some((v) => v >= wc.target);
    }
  }
}

const ALL_DIRS: Direction[] = ['left', 'right', 'up', 'down'];

function solve(lesson: (typeof LESSONS)[number], maxDepth: number): Direction[] | null {
  const wc = lesson.winCondition;
  const forbidden = new Set<Direction>(
    wc.type === 'reach-value' || wc.type === 'survive-moves' ? (wc.forbiddenDirs ?? []) : [],
  );
  const start = tilesFromPosition(lesson.position);
  let frontier: Array<{ tiles: Tile[]; seq: Direction[] }> = [{ tiles: cloneTiles(start), seq: [] }];
  for (let depth = 1; depth <= maxDepth; depth += 1) {
    const next: Array<{ tiles: Tile[]; seq: Direction[] }> = [];
    for (const node of frontier) {
      for (const dir of ALL_DIRS) {
        if (forbidden.has(dir)) continue;
        const res = slideBoard(node.tiles, 4, dir);
        if (!res.moved) continue;
        const logical = cloneTiles(res.logicalTiles);
        if (isWin(node.tiles, logical, depth, lesson)) return [...node.seq, dir];
        next.push({ tiles: logical, seq: [...node.seq, dir] });
      }
    }
    frontier = next;
    if (frontier.length === 0) return null;
  }
  return null;
}

check('5 lessons, levels 1-5', LESSONS.length === 5 && LESSONS.every((l, i) => l.levelNumber === i + 1));
for (const lesson of LESSONS) {
  check(`${lesson.id}: position has 16 cells`, lesson.position.length === 16);
  const sol = solve(lesson, 6);
  check(`${lesson.id}: solvable`, sol !== null, sol ? sol.join(',') : 'NO SOLUTION');
}

// Merge rules
const t = tilesFromPosition([2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
const slid = slideBoard(t, 4, 'left');
check('merge rule: 2+2 -> 4 once', slid.logicalTiles.length === 1 && slid.logicalTiles[0]?.value === 4 && slid.gained === 4);
check('ghost tiles present during merge', slid.tiles.some((x) => x.removing) && slid.tiles.some((x) => x.justMerged));
const noDouble = slideBoard(tilesFromPosition([4, 4, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 4, 'left');
const vals = noDouble.logicalTiles.map((x) => x.value).sort((a, b) => a - b);
check('merge at most once per move (4,4,8 -> 8,8 not 16)', JSON.stringify(vals) === JSON.stringify([8, 8]), JSON.stringify(vals));

// Daily determinism: same seed -> same initial board and spawn sequence; state save/restore resumes identically.
const prngA = Mulberry32.fromSeedString('2026-12-24');
const boardA = initialTiles(4, () => prngA.next());
const prngB = Mulberry32.fromSeedString('2026-12-24');
const boardB = initialTiles(4, () => prngB.next());
check(
  'daily seed determinism (same date -> same board)',
  JSON.stringify(gridValues(boardA, 4)) === JSON.stringify(gridValues(boardB, 4)),
);
const savedState = prngA.getState();
const spawn1 = spawnTile(boardA, 4, () => prngA.next());
const prngRestored = Mulberry32.fromState(savedState);
const spawn2 = spawnTile(boardA, 4, () => prngRestored.next());
check(
  'prng state save/restore resumes the same spawn',
  spawn1 !== null && spawn2 !== null && spawn1.row === spawn2.row && spawn1.col === spawn2.col && spawn1.value === spawn2.value,
);
check('canMove false on a dead full board', !canMove(tilesFromPosition([2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2, 4, 8, 16, 32, 64]), 4));
check('canMove true with an empty cell', canMove(tilesFromPosition([2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 4));

console.log(failures === 0 ? 'ALL OK' : `${failures} FAILURES`);
if (failures > 0) process.exit(1);
