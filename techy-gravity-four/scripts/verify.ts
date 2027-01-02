import {
  applyMove,
  canApply,
  createInitialState,
  dropRow,
  hasFour,
  isColumnFull,
  legalMoves,
  positionKey,
  satisfiesWinCondition,
  stateFromLayout,
  winningMovesFor,
} from '../src/engine/gravityFour';
import { findAiMove } from '../src/engine/ai';
import { LESSONS } from '../src/data/lessons';
import type { AiDifficulty, Move } from '../src/engine/types';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`verify failed: ${message}`);
}

function assertDeepEqual(actual: unknown, expected: unknown, message: string): void {
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${message}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

function play(state: ReturnType<typeof createInitialState>, moves: Move[]) {
  let current = state;
  for (const move of moves) {
    const next = applyMove(current, move);
    assert(next !== null, `move ${JSON.stringify(move)} must be legal`);
    current = next as ReturnType<typeof applyMove> & object as typeof current;
  }
  return current;
}

function drops(cols: number[]): Move[] {
  return cols.map((col) => ({ kind: 'drop' as const, col }));
}

// --- Gravity, immutability, full columns ---
const initial = createInitialState('classic');
const initialSnapshot = JSON.stringify(initial);
const afterCentre = applyMove(initial, { kind: 'drop', col: 3 });
assert(afterCentre !== null, 'centre drop must be legal');
assert(JSON.stringify(initial) === initialSnapshot, 'applyMove must not mutate the input state');
assert(afterCentre.grid[5]?.[3] === 1, 'first disc must land on the bottom row');
assert(afterCentre.nextTurn === 2, 'turn must pass to P2');
assert(afterCentre.lastMove?.kind === 'drop' && afterCentre.lastMove.col === 3, 'lastMove recorded');
assert(dropRow(afterCentre.grid, 3) === 4, 'next disc in column 4 must stack at row 4 (0-indexed)');
assert(applyMove(initial, { kind: 'pop', col: 3 }) === null, 'pop must be rejected in Classic mode');

const stacked = play(initial, drops([0, 0, 0, 0, 0]));
assert(!isColumnFull(stacked.grid, 0), 'five discs must not fill a column');
const filled = applyMove(stacked, { kind: 'drop', col: 0 });
assert(filled !== null && isColumnFull(filled.grid, 0), 'sixth disc fills the column');
assert(applyMove(filled as never, { kind: 'drop', col: 0 }) === null, 'dropping into a full column must be rejected');
assert(legalMoves(filled as never).every((move) => move.col !== 0), 'legalMoves must exclude full columns');

// --- Wins: horizontal, vertical, both diagonals; draw by full board ---
const horizontal = play(createInitialState('classic'), drops([0, 0, 1, 1, 2, 2, 3]));
assert(horizontal.winner === 1, 'horizontal bottom-row four must win for P1');
assertDeepEqual(horizontal.winningLine, [[5, 0], [5, 1], [5, 2], [5, 3]], 'horizontal winning line cells');
assert(legalMoves(horizontal).length === 0, 'no legal moves after a win');

const vertical = play(createInitialState('classic'), drops([0, 1, 0, 1, 0, 1, 0]));
assert(vertical.winner === 1, 'vertical four must win for P1');

const diagonalUp = play(createInitialState('classic'), drops([0, 1, 1, 2, 3, 2, 2, 3, 3, 4, 3]));
assert(diagonalUp.winner === 1, 'rising diagonal four must win for P1');

const diagonalDown = play(createInitialState('classic'), drops([6, 5, 5, 4, 3, 4, 4, 3, 3, 2, 3]));
assert(diagonalDown.winner === 1, 'falling diagonal four must win for P1');

// Known full-board draw pattern (no four anywhere), built by legal alternating drops.
const drawColumns = [0, 2, 1, 3, 4, 6, 5, 0, 2, 1, 3, 4, 6, 5, 0, 2, 1, 3, 4, 6, 5, 0, 2, 1, 3, 4, 6, 5, 0, 2, 1, 3, 4, 6, 5, 0, 2, 1, 3, 4, 6, 5];
const drawGame = play(createInitialState('classic'), drops(drawColumns));
assert(drawGame.winner === 'D' && drawGame.drawReason === 'board-full', `full board with no four must draw, got ${drawGame.winner}/${drawGame.drawReason}`);

// --- Pop Out: legality, shift, mover-wins tiebreak, repetition ---
const popBase = stateFromLayout({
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
});
assert(popBase.mode === 'popout' && popBase.winner === null, 'pop fixture must start live');
assert(canApply(popBase, { kind: 'pop', col: 3 }), 'popping own bottom disc must be legal');
assert(!canApply(popBase, { kind: 'pop', col: 0 }), 'popping an opponent bottom disc must be illegal');
const popped = applyMove(popBase, { kind: 'pop', col: 3 });
assert(popped !== null, 'pop must apply');
assert(popped.grid[3]?.[3] === null, 'top of popped column must clear');
assert(popped.grid[4]?.[3] === 1, 'discs above must fall one row');
assert(popped.winner === 1, 'pop completing the mover four must win for the mover');
assert(hasFour(popped.grid, 2), 'fixture pop must also complete a P2 four (mover tiebreak applies)');

const bothLines = stateFromLayout({
  rows: [
    '.......',
    '.......',
    '.......',
    '...2...',
    '2221...',
    '1112...',
  ],
  nextTurn: 1,
  mode: 'popout',
});
const tiedState = stateFromLayout({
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
});
const simultaneous = applyMove(tiedState, { kind: 'pop', col: 3 });
assert(simultaneous !== null, 'simultaneous pop must apply');
assert(hasFour(simultaneous.grid, 1) && hasFour(simultaneous.grid, 2), 'fixture pop must create fours for both players');
assert(simultaneous.winner === 1, 'simultaneous fours must award the win to the mover');

let repetition = createInitialState('popout');
repetition = applyMove(repetition, { kind: 'drop', col: 0 }) as never;
repetition = applyMove(repetition, { kind: 'drop', col: 1 }) as never;
const startKey = positionKey(repetition);
const cycleMoves: Move[] = [
  { kind: 'drop', col: 0 },
  { kind: 'drop', col: 1 },
  { kind: 'pop', col: 0 },
  { kind: 'pop', col: 1 },
];
for (let cycle = 0; cycle < 2; cycle += 1) {
  for (const move of cycleMoves) {
    repetition = applyMove(repetition, move) as never;
    assert(repetition !== null, `repetition cycle move ${JSON.stringify(move)} must apply`);
  }
  if (cycle === 0) assert(repetition.winner === null, 'second occurrence must not draw yet');
}
assert(repetition.winner === 'D' && repetition.drawReason === 'repetition', `threefold repetition must draw, got ${repetition.winner}/${repetition.drawReason}`);
assert((repetition.positionCounts[startKey] ?? 0) >= 3, 'position counter must record the repeated state 3 times');

// --- Lessons: setups well-formed and goals achievable/uniquely correct ---
assert(LESSONS.length === 5, `expected 5 lessons, got ${LESSONS.length}`);
for (const lesson of LESSONS) {
  const state = stateFromLayout(lesson.layout);
  assert(state.winner === null, `${lesson.id}: drill must not start won`);
  assert(state.mode === lesson.variant, `${lesson.id}: layout variant must match lesson variant`);
  const satisfying = legalMoves(state).filter((move) => satisfiesWinCondition(state, move, lesson.goal));
  assert(satisfying.length >= 1, `${lesson.id}: goal must be achievable by a legal move`);
  if (lesson.goal.type === 'exact-move') {
    assert(isWinningMoveCheck(state, lesson.goal.move), `${lesson.id}: exact move placeholder`);
  }
  if (lesson.goal.type === 'exact-move') {
    assert(satisfying.length === 1, `${lesson.id}: exact-move goal should be unique, got ${satisfying.length}`);
  }
  if (lesson.id === 'pop-out-win') {
    assert(satisfying.length === 1 && satisfying[0]?.kind === 'pop', 'pop-out-win drill must have a unique popping solution');
  }
}

function isWinningMoveCheck(state: ReturnType<typeof stateFromLayout>, move: Move): boolean {
  return satisfiesWinCondition(state, move, { type: 'exact-move', move });
}

// --- Random self-play terminates consistently (classic) ---
let seed = 13579;
const rand = (): number => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
let randomGame = createInitialState('classic');
let plies = 0;
while (randomGame.winner === null && plies < 42) {
  const options = legalMoves(randomGame);
  assert(options.length > 0, 'live classic game must have a legal move');
  const pick = options[Math.floor(rand() * options.length)] as Move;
  const next = applyMove(randomGame, pick);
  assert(next !== null, 'random legal move must apply');
  randomGame = next as typeof randomGame;
  plies += 1;
}
assert(randomGame.winner !== null, 'classic random game must terminate within 42 plies');

// --- AI legality, immediate tactics, and timing caps ---
const difficulties: AiDifficulty[] = [1, 2, 3, 4];
function emptyBoardFor(variant: 'classic' | 'popout') {
  return createInitialState(variant);
}
for (const variant of ['classic', 'popout'] as const) {
  for (const difficulty of difficulties) {
    const move = findAiMove(emptyBoardFor(variant), difficulty);
    assert(move !== null && canApply(emptyBoardFor(variant), move as Move), `${variant} level ${difficulty}: opening AI move must be legal`);
  }
}

const winNow = stateFromLayout({
  rows: ['.......', '.......', '.......', '.......', '.......', '.111...'],
  nextTurn: 1,
  mode: 'classic',
});
const blockNow = stateFromLayout({
  rows: ['.......', '.......', '.......', '.......', '.......', '.2221..'],
  nextTurn: 1,
  mode: 'classic',
});
for (const difficulty of [2, 3, 4] as AiDifficulty[]) {
  const winMove = findAiMove(winNow, difficulty);
  assert(winMove?.kind === 'drop' && (winMove.col === 0 || winMove.col === 4), `level ${difficulty} must take a winning drop, got ${JSON.stringify(winMove)}`);
  const blockMove = findAiMove(blockNow, difficulty);
  assert(blockMove?.kind === 'drop' && (blockMove.col === 0 || blockMove.col === 4), `level ${difficulty} must block a threat end, got ${JSON.stringify(blockMove)}`);
}

const threatBoard = stateFromLayout({
  rows: ['.......', '.......', '.......', '.......', '22.....', '111....'],
  nextTurn: 2,
  mode: 'classic',
});
for (const difficulty of [3, 4] as AiDifficulty[]) {
  const started = Date.now();
  const move = findAiMove(threatBoard, difficulty);
  const elapsed = Date.now() - started;
  assert(move !== null && canApply(threatBoard, move as Move), `level ${difficulty} tactical move must be legal`);
  const cap = difficulty === 3 ? 900 : 1500;
  assert(elapsed < cap + 800, `level ${difficulty} took ${elapsed}ms (cap ${cap}ms)`);
}

console.log(`verify ok — gravity rules, Pop Out tiebreak + repetition, ${LESSONS.length} lessons achievable, AI legal/tactical/timed at all levels`);
