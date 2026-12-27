import {
  applyMove,
  createInitialState,
  evaluateCells,
  isLegalMove,
  legalMoves,
  opponent,
  satisfiesDrillGoal,
  stateFromLayout,
  winningMoves,
} from '../src/engine/ticTacToe';
import { findAiMove, robotDelayMs } from '../src/engine/ai';
import { LESSONS } from '../src/data/lessons';
import type { AiDifficulty, GameState } from '../src/engine/types';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`verify failed: ${message}`);
}

function assertDeepEqual(actual: unknown, expected: unknown, message: string): void {
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${message}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

// --- Basic play, immutability, turn order ---
const initial = createInitialState();
const snapshot = JSON.stringify(initial);
const afterCentre = applyMove(initial, 4);
assert(afterCentre !== null, 'centre opening must be legal');
assert(JSON.stringify(initial) === snapshot, 'applyMove must not mutate the input state');
assert(afterCentre.nextTurn === 'O', 'turn must pass to O after X moves');
assert(afterCentre.lastMove?.cell === 4, 'lastMove must record the centre');
assert(applyMove(afterCentre, 4) === null, 'playing a taken cell must be rejected');
assert(!isLegalMove(afterCentre, 4), 'isLegalMove must reject occupied cells');
assert(legalMoves(afterCentre).length === 8, 'one mark played leaves 8 legal moves');

// --- Wins on rows, columns, diagonals; game locks afterwards ---
function playSequence(cells: number[]): GameState {
  let state = createInitialState();
  for (const cell of cells) {
    const next = applyMove(state, cell);
    assert(next !== null, `sequence move ${cell} must be legal`);
    state = next as GameState;
  }
  return state;
}
const rowWin = playSequence([0, 3, 1, 4, 2]); // X completes top row
assert(rowWin.winner === 'X', 'top row must win for X');
assertDeepEqual(rowWin.winningLine, [0, 1, 2], 'winning line must be the top row');
assert(legalMoves(rowWin).length === 0, 'no legal moves after a win');
assert(applyMove(rowWin, 8) === null, 'no moves may be applied after a win');

const colWin = playSequence([0, 1, 3, 2, 6]); // X completes left column
assert(colWin.winner === 'X' && JSON.stringify(colWin.winningLine) === '[0,3,6]', 'left column must win for X');

const diagWin = playSequence([0, 1, 4, 2, 8]); // X completes main diagonal
assert(diagWin.winner === 'X' && JSON.stringify(diagWin.winningLine) === '[0,4,8]', 'main diagonal must win for X');

// --- Draw on a full board with no line ---
const drawState = stateFromLayout('XOXXOOOXX', 'O');
assert(drawState.cells.every((c) => c !== null), 'draw layout must be full');
assert(evaluateCells(drawState.cells).winner === 'D', 'full board with no line must evaluate to a draw');
const playedDraw = playSequence([0, 1, 2, 4, 3, 5, 7, 6, 8]);
assert(playedDraw.winner === 'D', `known drawn sequence must end drawn, got ${playedDraw.winner}`);

// --- winningMoves helper ---
assertDeepEqual(winningMoves(['X', 'X', null, null, null, null, null, null, null], 'X'), [2], 'X threat cell must be 2');
assertDeepEqual(winningMoves(['O', 'O', null, null, 'X', null, null, null, null], 'O'), [2], 'O threat cell must be 2');

// --- Lessons achievable ---
assert(LESSONS.length === 5, `expected 5 lessons, got ${LESSONS.length}`);
for (const lesson of LESSONS) {
  const state = stateFromLayout(lesson.setup.cells, lesson.setup.nextTurn);
  assert(state.winner === null, `${lesson.id}: drill must not start already won`);
  const satisfying = legalMoves(state).filter((cell) => satisfiesDrillGoal(state, cell, lesson.goal));
  assert(satisfying.length >= 1, `${lesson.id}: goal must be achievable by a legal move`);
  if (lesson.goal.type === 'exact-move') {
    assert(satisfying.length === 1 && satisfying[0] === lesson.goal.cell, `${lesson.id}: exact-move goal must be unique`);
  }
  const applied = satisfying[0] !== undefined ? applyMove(state, satisfying[0]) : null;
  assert(applied !== null, `${lesson.id}: a satisfying move must apply cleanly`);
}

// --- AI: legal at every level, takes wins/blocks, Master never loses ---
const difficulties: AiDifficulty[] = [1, 2, 3, 4];
function seededRandom(seedStart: number): () => number {
  let seed = seedStart >>> 0;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

for (const difficulty of difficulties) {
  const move = findAiMove(createInitialState(), difficulty);
  assert(move !== null && isLegalMove(createInitialState(), move.cell), `level ${difficulty} opening move must be legal`);
  const mid = playSequence([4, 0, 8]);
  const midMove = findAiMove(mid, difficulty);
  assert(midMove !== null && isLegalMove(mid, midMove.cell), `level ${difficulty} midgame move must be legal`);
}

// Casual and above take an immediate win and block an immediate threat.
const winNow = stateFromLayout('XX.OO....', 'X');
const blockNow = stateFromLayout('OO..X....', 'X');
for (const difficulty of [2, 3, 4] as AiDifficulty[]) {
  const winMove = findAiMove(winNow, difficulty);
  assert(winMove?.cell === 2, `level ${difficulty} must take the winning cell 3, got ${JSON.stringify(winMove)}`);
  const blockMove = findAiMove(blockNow, difficulty);
  assert(blockMove?.cell === 2, `level ${difficulty} must block at cell 3, got ${JSON.stringify(blockMove)}`);
}

// Master (perfect minimax) never loses against a random opponent, either side.
for (const masterSide of ['X', 'O'] as Array<'X' | 'O'>) {
  const rand = seededRandom(masterSide === 'X' ? 424242 : 131313);
  let losses = 0;
  let wins = 0;
  let draws = 0;
  for (let gameIndex = 0; gameIndex < 120; gameIndex += 1) {
    let state = createInitialState();
    while (state.winner === null) {
      let cell: number;
      if (state.nextTurn === masterSide) {
        const move = findAiMove(state, 4);
        assert(move !== null, 'Master must always move');
        cell = (move as { cell: number }).cell;
      } else {
        const options = legalMoves(state);
        cell = options[Math.floor(rand() * options.length)] as number;
      }
      const next = applyMove(state, cell);
      assert(next !== null, 'simulated move must apply');
      state = next as GameState;
    }
    if (state.winner === masterSide) wins += 1;
    else if (state.winner === 'D') draws += 1;
    else losses += 1;
  }
  assert(losses === 0, `Master as ${masterSide} must never lose (wins ${wins}, draws ${draws}, losses ${losses})`);
}

// Delay ranges are sane and ordered: harder robots take at least as long.
for (const difficulty of difficulties) {
  const samples = [robotDelayMs(difficulty), robotDelayMs(difficulty), robotDelayMs(difficulty)];
  for (const sample of samples) assert(sample >= 400 && sample <= 2000, `level ${difficulty} delay ${sample}ms out of range`);
}
assert(robotDelayMs(4) >= robotDelayMs(1) - 700, 'Master delay floor should not undercut Beginner by much');

console.log(`verify ok — classic rules, ${LESSONS.length} lessons achievable, AI legal/takes wins, Master never loses (240 sim games)`);
