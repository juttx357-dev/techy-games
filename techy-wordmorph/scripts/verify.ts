import { WORDS, WORD_SET } from '../src/data/words';
import { LESSONS } from '../src/data/lessons';
import {
  PAR_RANGES,
  canonicalPair,
  dailyLevel,
  differentByOne,
  generateLevel,
  hintNext,
  neighbors,
  shortestPath,
  validateStep,
} from '../src/engine/wordGraph';
import { Mulberry32 } from '../src/engine/prng';
import type { Difficulty } from '../src/engine/types';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`verify failed: ${message}`);
}

function assertValidPath(path: string[], label: string): void {
  assert(path.length >= 2, `${label}: path too short`);
  for (const word of path) assert(WORD_SET.has(word), `${label}: ${word} not in word list`);
  for (let i = 1; i < path.length; i += 1) {
    assert(differentByOne(path[i - 1] as string, path[i] as string), `${label}: ${path[i - 1]} -> ${path[i]} is not a one-letter step`);
  }
  assert(new Set(path).size === path.length, `${label}: path repeats a word`);
}

// Dictionary contract.
assert(WORDS.length >= 500, `expected >=500 words, got ${WORDS.length}`);
assert(new Set(WORDS).size === WORDS.length, 'dictionary has duplicates');
for (const word of WORDS) {
  assert(/^[A-Z]{4}$/.test(word), `dictionary word is not 4 uppercase letters: ${word}`);
}
const CORE = ['COLD', 'CORD', 'CARD', 'WARD', 'WARM', 'HEAD', 'HEAL', 'SEAL', 'GAME', 'TAME', 'TIME', 'SHIP', 'SHOP'];
for (const core of CORE) assert(WORD_SET.has(core), `core word missing: ${core}`);

// Adjacency sanity.
assert(neighbors('COLD').includes('CORD'), 'COLD neighbours must include CORD');
assert(neighbors('COLD').includes('GOLD'), 'COLD neighbours must include GOLD');
assert(!neighbors('COLD').includes('WARM'), 'COLD neighbours must not include WARM');
assert(!differentByOne('COLD', 'COLD'), 'a word is not one letter away from itself');
assert(differentByOne('COLD', 'CORD'), 'COLD->CORD is one letter');

// Step validation: duplicate / cycle rejection.
assert(validateStep('COLD', 'CORD', new Set(['COLD'])) === null, 'valid step COLD->CORD rejected');
assert(validateStep('CORD', 'COLD', new Set(['COLD', 'CORD'])) === 'duplicate', 'cycle back to COLD must be duplicate');
assert(validateStep('COLD', 'WARM', new Set(['COLD'])) === 'one-letter', 'COLD->WARM must be one-letter error');
assert(validateStep('COLD', 'ZZZZ', new Set(['COLD'])) === 'not-word', 'ZZZZ must be not-word error');

// Hint moves toward the target along an unused neighbour.
assert(hintNext('COLD', 'CARD', new Set(['COLD'])) === 'CORD', 'hint from COLD toward CARD must be CORD');
assert(hintNext('CORD', 'CARD', new Set(['COLD', 'CORD'])) === 'CARD', 'hint from CORD toward CARD must be CARD');

// Lessons: exact pars and legal paths.
const EXPECTED_PARS: Record<string, number> = {
  'cold-card': 2,
  'head-seal': 2,
  'game-time': 2,
  'cold-warm': 4,
};
assert(LESSONS.length === 4, `expected 4 lessons, got ${LESSONS.length}`);
for (const lesson of LESSONS) {
  assert(lesson.solutionPath[0] === lesson.start, `${lesson.id}: path must start at ${lesson.start}`);
  assert(lesson.solutionPath[lesson.solutionPath.length - 1] === lesson.target, `${lesson.id}: path must end at ${lesson.target}`);
  assert(lesson.par === lesson.solutionPath.length - 1, `${lesson.id}: par must equal path steps`);
  assert(lesson.par === EXPECTED_PARS[lesson.id], `${lesson.id}: expected par ${EXPECTED_PARS[lesson.id]}, got ${lesson.par}`);
  assertValidPath(lesson.solutionPath, lesson.id);
  const bfs = shortestPath(lesson.start, lesson.target);
  assert(bfs !== null && bfs.length - 1 === lesson.par, `${lesson.id}: BFS shortest path must match par`);
}
const coldWarm = LESSONS.find((l) => l.id === 'cold-warm');
assert(coldWarm?.solutionPath.join(' ') === 'COLD CORD CARD WARD WARM', 'cold-warm lesson path must be the classic ladder');

// Generated levels: 100 levels, no canonical duplicates, valid BFS paths, par in range.
const rng = new Mulberry32(20261225);
const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];
const excludeByDifficulty: Record<Difficulty, Set<string>> = {
  easy: new Set<string>(),
  medium: new Set<string>(),
  hard: new Set<string>(),
};
const seenPairs = new Set<string>();
for (let i = 0; i < 100; i += 1) {
  const difficulty = difficulties[i % difficulties.length] as Difficulty;
  const level = generateLevel({ difficulty, rng, excludePairs: excludeByDifficulty[difficulty] });
  assert(level !== null, `level ${i} (${difficulty}) was unexpectedly exhausted`);
  const pair = canonicalPair(level.start, level.target);
  assert(!seenPairs.has(pair), `duplicate canonical pair generated: ${pair}`);
  seenPairs.add(pair);
  excludeByDifficulty[difficulty].add(pair);
  const [minPar, maxPar] = PAR_RANGES[difficulty];
  assert(level.par >= minPar && level.par <= maxPar, `level ${i} par ${level.par} outside ${difficulty} range ${minPar}-${maxPar}`);
  assert(level.shortestPath[0] === level.start, `level ${i} path must start at start`);
  assert(level.shortestPath[level.shortestPath.length - 1] === level.target, `level ${i} path must end at target`);
  assert(level.shortestPath.length - 1 === level.par, `level ${i} par must equal BFS steps`);
  assertValidPath(level.shortestPath, `level ${i}`);
  const bfs = shortestPath(level.start, level.target);
  assert(bfs !== null && bfs.length - 1 === level.par, `level ${i} BFS distance must equal par`);
}

// Daily determinism: same UTC date, same puzzle everywhere.
const dailyA = dailyLevel('2026-12-25');
const dailyB = dailyLevel('2026-12-25');
assert(JSON.stringify(dailyA) === JSON.stringify(dailyB), 'daily level must be deterministic for a date');
assert(dailyA.par >= PAR_RANGES.medium[0] && dailyA.par <= PAR_RANGES.medium[1], `daily par ${dailyA.par} must be Medium 5-6`);
assertValidPath(dailyA.shortestPath, 'daily');

console.log(`verify ok — ${WORDS.length} words, ${LESSONS.length} lessons, 100 generated levels, daily ${dailyA.start}->${dailyA.target} par ${dailyA.par}`);
