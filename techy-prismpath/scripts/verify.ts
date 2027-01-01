import { LEVELS, DOT, E, WALL, em, fi, mi, sp, tg } from '../src/data/levels';
import { LESSONS } from '../src/data/lessons';
import type { Level } from '../src/engine/types';
import { applySolution, bruteMinFlips, orientationsOf, reflectDir, rotateTile, trace } from '../src/engine/rayTracer';
import { dailyPuzzle } from '../src/engine/daily';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`verify failed: ${message}`);
}

function solutionFlips(level: Level): number {
  const start = orientationsOf(level.grid);
  return Object.entries(level.solution).filter(([key, value]) => start[key] !== value).length;
}

function checkLevelLike(level: Level, label: string): void {
  const startTrace = trace(level.grid);
  assert(startTrace.won === false, `${label}: must start unsolved`);
  const solvedTrace = trace(applySolution(level.grid, level.solution));
  assert(solvedTrace.won === true, `${label}: applying solution must win`);
  const brute = bruteMinFlips(level.grid);
  assert(brute === level.par, `${label}: par ${level.par} must equal brute-force minimum ${brute}`);
  assert(solutionFlips(level) === level.par, `${label}: solution must flip exactly par tiles`);
}

// --- Mirror reflection tables ---
assert(reflectDir(0, 0) === 1 && reflectDir(1, 0) === 0 && reflectDir(2, 0) === 3 && reflectDir(3, 0) === 2, 'slash (/) mirror must map N<->E, S<->W');
assert(reflectDir(0, 1) === 3 && reflectDir(1, 1) === 2 && reflectDir(2, 1) === 1 && reflectDir(3, 1) === 0, 'backslash (\\\\) mirror must map N<->W, S<->E');

// --- Splitter passes straight AND reflects ---
const splitterGrid = [
  [DOT, DOT, DOT, DOT, DOT],
  [em(E, 'amber'), DOT, sp(1), DOT, tg('amber')],
  [DOT, DOT, DOT, DOT, DOT],
  [DOT, DOT, tg('amber'), DOT, DOT],
  [DOT, DOT, DOT, DOT, DOT],
];
const splitterTrace = trace(splitterGrid);
assert(splitterTrace.litTargets.has('1,4'), 'splitter straight-through beam must light the east target');
assert(splitterTrace.litTargets.has('3,2'), 'splitter reflected beam must light the south target');
assert(splitterTrace.won === true, 'splitter board with both targets lit must be won');

// --- Filter recolors the beam ---
const filterGrid = [
  [DOT, DOT, DOT, DOT, DOT],
  [em(E, 'amber'), DOT, fi('sky'), DOT, tg('sky')],
  [DOT, DOT, DOT, DOT, DOT],
];
const filterTrace = trace(filterGrid);
assert(filterTrace.litTargets.has('1,4'), 'sky target must light after the sky filter');
assert(filterTrace.won === true, 'filter board must be won');
const wrongColorGrid = [
  [DOT, DOT, DOT, DOT, DOT],
  [em(E, 'amber'), DOT, fi('rose'), DOT, tg('sky')],
  [DOT, DOT, DOT, DOT, DOT],
];
assert(trace(wrongColorGrid).won === false, 'rose beam must not light a sky crystal');

// --- Cycle guard: four-mirror loop terminates ---
const loopGrid = [
  [DOT, DOT, DOT, DOT, DOT],
  [DOT, mi(0), em(E, 'amber'), mi(1), DOT],
  [DOT, DOT, DOT, DOT, DOT],
  [DOT, mi(1), DOT, mi(0), DOT],
  [DOT, DOT, DOT, DOT, WALL],
];
const loopTrace = trace(loopGrid);
assert(loopTrace.segments.length <= 256, 'mirror loop must stop at the segment cap');
assert(loopTrace.won === false, 'mirror loop with no targets must not be won');

// Splitter inside the loop also terminates via the visited-state guard.
const splitterLoopGrid = [
  [DOT, DOT, DOT, DOT, DOT],
  [DOT, mi(0), em(E, 'amber'), sp(1), DOT],
  [DOT, DOT, DOT, DOT, DOT],
  [DOT, mi(1), DOT, mi(0), DOT],
  [DOT, DOT, DOT, DOT, DOT],
];
const splitterLoopTrace = trace(splitterLoopGrid);
assert(splitterLoopTrace.segments.length <= 256, 'splitter loop must stop at the segment cap');

// --- Every level and lesson ---
assert(LEVELS.length === 12, `expected 12 levels, got ${LEVELS.length}`);
for (const level of LEVELS) checkLevelLike(level, `level ${level.id} (${level.name})`);
assert(LESSONS.length === 4, `expected 4 lessons, got ${LESSONS.length}`);
for (const lesson of LESSONS) {
  checkLevelLike({ id: 0, name: lesson.id, tier: 'Intro', grid: lesson.grid, par: lesson.par, solution: lesson.solution }, `lesson ${lesson.id}`);
}

// --- Daily determinism + guarantees ---
const dailyA = dailyPuzzle('2026-12-30');
const dailyB = dailyPuzzle('2026-12-30');
assert(JSON.stringify(dailyA.grid) === JSON.stringify(dailyB.grid), 'daily grid must be deterministic for a date');
assert(JSON.stringify(dailyA.solution) === JSON.stringify(dailyB.solution), 'daily solution must be deterministic');
assert(dailyA.par === dailyB.par, 'daily par must be deterministic');
assert(trace(dailyA.grid).won === false, 'daily puzzle must start unsolved');
assert(trace(applySolution(dailyA.grid, dailyA.solution)).won === true, 'daily solution must win');
assert(bruteMinFlips(dailyA.grid) === dailyA.par, 'daily par must equal the brute-force minimum');
assert(dailyA.par >= 2, 'daily par must be at least 2 after scrambling');

// --- Locked tiles, absorb semantics, ragged grids, segment colours ---
const lockedGrid = [
  [em(E, 'amber'), mi(0, true), tg('amber')],
];
assert(rotateTile(lockedGrid, 0, 1) === lockedGrid, 'rotating a locked mirror must be a no-op');
const lockedApplied = applySolution(lockedGrid, { '0,1': 1 });
assert((lockedApplied[0]?.[1] as { orientation: number }).orientation === 0, 'applySolution must not rotate locked tiles');

const absorbGrid = [
  [em(E, 'sky'), tg('sky'), tg('sky')],
];
const absorbTrace = trace(absorbGrid);
assert(absorbTrace.litTargets.has('0,1'), 'first crystal must light');
assert(!absorbTrace.litTargets.has('0,2'), 'crystal must absorb the beam — the crystal behind it stays dark');
assert(absorbTrace.won === false, 'absorbed beam cannot win a two-crystal row');

const zeroTargetTrace = trace([[em(E, 'amber'), DOT, DOT]]);
assert(zeroTargetTrace.won === false, 'a grid with no targets is never won');

const raggedTrace = trace([[em(E, 'amber')], [DOT, DOT]] as never);
assert(raggedTrace.segments.length === 0 && raggedTrace.won === false, 'ragged grid must trace safely to an empty result');

// Segment after the filter carries the filter colour.
const segFilterGrid = [
  [em(E, 'amber'), DOT, fi('sky'), DOT, tg('sky')],
];
const segTrace = trace(segFilterGrid);
const afterFilter = segTrace.segments.filter((s) => s.x1 >= 2.5);
assert(afterFilter.length > 0 && afterFilter.every((s) => s.color === 'sky'), 'segments leaving the filter must be sky-coloured');

// Splitter loop terminates with a sane, bounded trace.
assert(splitterLoopTrace.segments.length <= 256 && splitterLoopTrace.segments.length > 0, 'splitter loop trace must be bounded and non-empty');

// Daily guarantees hold across several dates, not just one.
for (const date of ['2026-01-01', '2026-06-15', '2027-03-09', '2028-11-27']) {
  const daily = dailyPuzzle(date);
  assert(trace(daily.grid).won === false, `daily ${date} must start unsolved`);
  assert(trace(applySolution(daily.grid, daily.solution)).won === true, `daily ${date} solution must win`);
  assert(bruteMinFlips(daily.grid) === daily.par && daily.par >= 2, `daily ${date} par must be exact and >= 2`);
}

console.log(`verify ok — reflections, splitter, filter, cycle guard, ${LEVELS.length} levels + ${LESSONS.length} lessons exact-par, daily deterministic (par ${dailyA.par})`);
