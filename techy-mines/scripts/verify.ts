import {
  buildBoard,
  chord,
  countFlags,
  createBoardFromLayout,
  drillGoalSatisfied,
  indexOf,
  isWon,
  remainingMines,
  reveal,
  toggleFlag,
} from '../src/engine/mines';
import { getHintForPlayer, verifySolvable } from '../src/engine/solver';
import { DIFFICULTIES, boardFromSeed, dailyBoard, fallbackBoard, generateBoard, mineCoords } from '../src/engine/generator';
import { Mulberry32 } from '../src/engine/prng';
import { LESSONS } from '../src/data/lessons';
import type { DifficultyId } from '../src/engine/types';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`verify failed: ${message}`);
}

function assertDeepEqual(actual: unknown, expected: unknown, message: string): void {
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${message}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

// --- Engine basics: flood, flags, counter, chord, win/loss ---
const small = buildBoard(4, 4, [indexOf(4, 0, 0)]);
const openedFar = reveal(small, 3, 3);
assert(openedFar !== null && !openedFar.hitMine, 'far reveal must be safe');
const revealedCount = openedFar.board.cells.filter((c) => c.revealed).length;
assert(revealedCount === 15, `flood from (3,3) must open every safe cell, got ${revealedCount}`);
assert(isWon(openedFar.board), 'all safe cells revealed must be a win (mine may stay hidden)');

const flagged = toggleFlag(small, 0, 0);
assert(flagged !== null && flagged.cells[0]?.flagged === true, 'flag toggle must flag a hidden mine');
assert(countFlags(flagged as never) === 1, 'flag count must be 1');
const unflagged = toggleFlag(flagged as never, 0, 0);
assert(unflagged !== null && unflagged.cells[0]?.flagged === false, 'second toggle must unflag');
assert(remainingMines(small) === 1, 'counter starts at mine total');
const overFlagged = toggleFlag(toggleFlag(small, 0, 1) as never, 0, 2) as never;
assert(remainingMines(overFlagged) === -1, 'counter must go negative on over-flagging');

const hitMine = reveal(small, 0, 0);
assert(hitMine !== null && hitMine.hitMine && hitMine.explodedIndex === 0, 'revealing a mine must report the hit');

const chordLayout = createBoardFromLayout({
  width: 5,
  height: 5,
  mines: [[2, 2]],
  flags: [[2, 2]],
  revealed: [[1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2], [3, 3]],
});
const chorded = chord(chordLayout, 1, 1);
assert(chorded !== null && !chorded.hitMine, 'chord on a satisfied clue must succeed safely');
assert(chorded.board.cells[indexOf(5, 0, 0)]?.revealed === true, 'chord must open (0,0)');
assert(chord(chordLayout, 1, 2) !== null, 'chord on another satisfied 1 must also work');
const unflaggedChordBase = createBoardFromLayout({
  width: 5,
  height: 5,
  mines: [[2, 2]],
  revealed: [[1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 1], [3, 2], [3, 3]],
});
assert(chord(unflaggedChordBase, 1, 1) === null, 'chord without matching flags must be a no-op');

// Misflagged chord hits the mine.
const misflagged = createBoardFromLayout({
  width: 3,
  height: 3,
  mines: [[0, 2]],
  flags: [[0, 0]],
  revealed: [[1, 1]],
});
const badChord = chord(misflagged, 1, 1);
assert(badChord !== null && badChord.hitMine, 'chording with a wrong flag must hit the mine');

// --- Solver honesty: a forced 50/50 must NOT verify ---
const guessBoard = buildBoard(3, 2, [2]); // mine at (0,2); open (1,0) floods to a coin flip
assert(verifySolvable(guessBoard, 1, 0) === false, 'solver must reject the forced-guess board');

// --- Generator: exclusion zone, solvability, every difficulty ---
const firstClicks: Array<[number, number]> = [[4, 4], [0, 0], [8, 8]];
for (const id of ['easy', 'medium', 'hard'] as DifficultyId[]) {
  const spec = DIFFICULTIES[id];
  for (const [fr, fc] of firstClicks) {
    const r = Math.min(fr, spec.height - 1);
    const c = Math.min(fc, spec.width - 1);
    const started = Date.now();
    const board = generateBoard(spec, new Mulberry32(9000 + r * 31 + c), r, c);
    const elapsed = Date.now() - started;
    assert(board !== null, `${id} at (${r},${c}) must generate a board`);
    assert(elapsed < 5000, `${id} generation took ${elapsed}ms`);
    assert(mineCoords(board as never).length === spec.mines, `${id} board must have ${spec.mines} mines`);
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= spec.height || nc < 0 || nc >= spec.width) continue;
        assert(board?.cells[indexOf(spec.width, nr, nc)]?.isMine === false, `${id}: opening 3x3 around (${r},${c}) must be mine-free`);
      }
    }
    assert(verifySolvable(board as never, r, c), `${id} board from (${r},${c}) must be zero-guess solvable`);
  }
}

// Fallback pool: seed boards verify from their own opening.
const FALLBACK_FIRSTS: Record<DifficultyId, [number, number]> = {
  easy: [4, 4],
  medium: [5, 5],
  hard: [7, 7],
};
for (const id of ['easy', 'medium', 'hard'] as DifficultyId[]) {
  const spec = DIFFICULTIES[id];
  const [fr, fc] = FALLBACK_FIRSTS[id];
  const fallback = fallbackBoard(spec, fr, fc);
  assert(fallback !== null, `${id} fallback pool must yield a board for its proven opening`);
  assert(verifySolvable(fallback as never, fr, fc), `${id} fallback board must verify solvable`);
}

// Fallback seeds themselves are genuine zero-guess boards.
assert(verifySolvable(boardFromSeed(DIFFICULTIES.easy, 1, 4, 4), 4, 4), 'easy fallback seed 1 must verify');
assert(verifySolvable(boardFromSeed(DIFFICULTIES.medium, 2, 5, 5), 5, 5), 'medium fallback seed 2 must verify');
assert(verifySolvable(boardFromSeed(DIFFICULTIES.hard, 1, 7, 7), 7, 7), 'hard fallback seed 1 must verify');

// --- Daily determinism ---
const dailyA = dailyBoard('2026-12-28');
const dailyB = dailyBoard('2026-12-28');
assertDeepEqual(mineCoords(dailyA), mineCoords(dailyB), 'same UTC date must give the same daily mines worldwide');
assert(verifySolvable(dailyA, 5, 5), 'daily board must be zero-guess solvable from its fixed opening');
const dailyOpened = reveal(dailyA, 5, 5);
assert(dailyOpened !== null && !dailyOpened.hitMine, 'daily fixed opening must be safe');

// --- Hints: wrong flag called out, then certain moves are safe/correct ---
const hintBase = generateBoard(DIFFICULTIES.easy, new Mulberry32(5150), 4, 4);
assert(hintBase !== null, 'hint fixture board must generate');
const opened = reveal(hintBase as never, 4, 4);
assert(opened !== null, 'hint fixture opening must reveal');
const safeCell = (opened.board.cells.find((cell) => !cell.isMine && !cell.revealed)) as never;
const wrongFlagged = toggleFlag(opened.board, (safeCell as { r: number; c: number }).r, (safeCell as { r: number; c: number }).c);
assert(wrongFlagged !== null, 'wrong-flag fixture must apply');
const wrongHint = getHintForPlayer(wrongFlagged as never);
assert(
  wrongHint !== null && wrongHint.action === 'unflag' && wrongHint.reason === 'Recheck this flag — it is not a mine.',
  `hint must call out the incorrect flag first, got ${JSON.stringify(wrongHint)}`,
);

const goodHint = getHintForPlayer(opened.board);
assert(goodHint !== null, 'a zero-guess board after opening must offer a certain hint');
if (goodHint && goodHint.action !== 'unflag') {
  const target = opened.board.cells[indexOf(opened.board.width, goodHint.r, goodHint.c)];
  if (goodHint.action === 'reveal') assert(target?.isMine === false, 'reveal hint must point at a safe cell');
  if (goodHint.action === 'flag') assert(target?.isMine === true, 'flag hint must point at a real mine');
}

// --- Lessons: setups well-formed and goals achievable by simulation ---
assert(LESSONS.length === 5, `expected 5 lessons, got ${LESSONS.length}`);
for (const lesson of LESSONS) {
  let board = createBoardFromLayout(lesson.layout);
  assert(!isWon(board), `${lesson.id}: drill must not start won`);
  const goal = lesson.goal;
  if (goal.type === 'flag-all') {
    for (const [r, c] of goal.targets) board = toggleFlag(board, r, c) as never;
    assert(drillGoalSatisfied(board, goal, null), `${lesson.id}: flag-all goal must be achievable`);
  } else if (goal.type === 'reveal-all') {
    for (const [r, c] of goal.targets) {
      const outcome = reveal(board, r, c);
      assert(outcome !== null && !outcome.hitMine, `${lesson.id}: reveal target (${r},${c}) must be safe`);
      board = outcome.board;
    }
    assert(drillGoalSatisfied(board, goal, null), `${lesson.id}: reveal-all goal must be achievable`);
  } else if (goal.type === 'flag-and-reveal') {
    for (const [r, c] of goal.flags) board = toggleFlag(board, r, c) as never;
    for (const [r, c] of goal.reveals) {
      const outcome = reveal(board, r, c);
      assert(outcome !== null && !outcome.hitMine, `${lesson.id}: reveal target (${r},${c}) must be safe`);
      board = outcome.board;
    }
    assert(drillGoalSatisfied(board, goal, null), `${lesson.id}: flag-and-reveal goal must be achievable`);
  } else {
    const outcome = chord(board, goal.r, goal.c);
    assert(outcome !== null && !outcome.hitMine, `${lesson.id}: chord target must chord safely`);
    board = outcome.board;
    assert(drillGoalSatisfied(board, goal, [goal.r, goal.c]), `${lesson.id}: chord-clear goal must be achievable`);
  }
}

console.log(`verify ok — engine, solver honesty, generator (3 difficulties), fallback pool, daily determinism, hints, ${LESSONS.length} lessons achievable`);
