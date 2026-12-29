import type { Board } from './mines';
import { buildBoard, indexOf } from './mines';
import { verifySolvable } from './solver';
import { Mulberry32 } from './prng';
import type { DifficultyId } from './types';

export interface DifficultySpec {
  id: DifficultyId;
  label: string;
  width: number;
  height: number;
  mines: number;
}

export const DIFFICULTIES: Record<DifficultyId, DifficultySpec> = {
  easy: { id: 'easy', label: 'Easy', width: 9, height: 9, mines: 10 },
  medium: { id: 'medium', label: 'Medium', width: 12, height: 12, mines: 22 },
  hard: { id: 'hard', label: 'Hard', width: 16, height: 16, mines: 40 },
};

export interface RngLike {
  next(): number;
}

export const MAX_ATTEMPTS = 150;

export const DAILY_FIRST = { r: 5, c: 5 } as const;

function excludedIndices(spec: DifficultySpec, firstR: number, firstC: number): Set<number> {
  const excluded = new Set<number>();
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      const r = firstR + dr;
      const c = firstC + dc;
      if (r >= 0 && r < spec.height && c >= 0 && c < spec.width) excluded.add(indexOf(spec.width, r, c));
    }
  }
  return excluded;
}

/** One random candidate: mines sampled outside the first click's 3×3 opening. */
export function sampleBoard(spec: DifficultySpec, rng: RngLike, firstR: number, firstC: number): Board {
  const excluded = excludedIndices(spec, firstR, firstC);
  const eligible: number[] = [];
  for (let idx = 0; idx < spec.width * spec.height; idx += 1) {
    if (!excluded.has(idx)) eligible.push(idx);
  }
  const count = Math.min(spec.mines, eligible.length);
  for (let i = 0; i < count; i += 1) {
    const j = i + Math.floor(rng.next() * (eligible.length - i));
    const tmp = eligible[i] as number;
    eligible[i] = eligible[j] as number;
    eligible[j] = tmp;
  }
  return buildBoard(spec.width, spec.height, eligible.slice(0, count));
}

export function boardFromSeed(spec: DifficultySpec, seed: number, firstR: number, firstC: number): Board {
  return sampleBoard(spec, new Mulberry32(seed), firstR, firstC);
}

export function mineCoords(board: Board): [number, number][] {
  return board.cells.filter((cell) => cell.isMine).map((cell) => [cell.r, cell.c] as [number, number]);
}

interface FallbackSeed {
  seed: number;
  firstR: number;
  firstC: number;
}

// Pre-verified zero-guess seed boards (re-verified at runtime before use).
const FALLBACK_SEEDS: Record<DifficultyId, FallbackSeed[]> = {
  easy: [
    { seed: 1, firstR: 4, firstC: 4 },
    { seed: 3, firstR: 4, firstC: 4 },
  ],
  medium: [
    { seed: 2, firstR: 5, firstC: 5 },
    { seed: 4, firstR: 5, firstC: 5 },
  ],
  hard: [
    { seed: 1, firstR: 7, firstC: 7 },
    { seed: 2, firstR: 7, firstC: 7 },
  ],
};

const TRANSFORMS: Array<(r: number, c: number, n: number) => [number, number]> = [
  (r, c) => [r, c],
  (r, c, n) => [c, n - 1 - r],
  (r, c, n) => [n - 1 - r, n - 1 - c],
  (r, c, n) => [n - 1 - c, r],
  (r, c, n) => [r, n - 1 - c],
  (r, c, n) => [n - 1 - r, c],
  (r, c, _n) => [c, r],
  (r, c, n) => [n - 1 - c, n - 1 - r],
];

/**
 * Fallback pool: shift/rotate a pre-verified seed board so its proven opening
 * lands on the player's first click, then re-verify before handing it out.
 * All specs are square, so the symmetry transforms stay in bounds modulo the
 * translation check. Returns null only if no seed can be translated safely.
 */
export function fallbackBoard(spec: DifficultySpec, firstR: number, firstC: number): Board | null {
  const n = spec.width;
  const excluded = excludedIndices(spec, firstR, firstC);
  for (const entry of FALLBACK_SEEDS[spec.id]) {
    const base = boardFromSeed(spec, entry.seed, entry.firstR, entry.firstC);
    const baseMines = mineCoords(base);
    for (const transform of TRANSFORMS) {
      const [tr, tc] = transform(entry.firstR, entry.firstC, n);
      const dr = firstR - tr;
      const dc = firstC - tc;
      const shifted: number[] = [];
      let ok = true;
      for (const [r, c] of baseMines) {
        const [mr, mc] = transform(r, c, n);
        const nr = mr + dr;
        const nc = mc + dc;
        if (nr < 0 || nr >= spec.height || nc < 0 || nc >= spec.width) { ok = false; break; }
        const idx = indexOf(spec.width, nr, nc);
        if (excluded.has(idx)) { ok = false; break; }
        shifted.push(idx);
      }
      if (!ok || shifted.length !== spec.mines) continue;
      const candidate = buildBoard(spec.width, spec.height, shifted);
      if (verifySolvable(candidate, firstR, firstC)) return candidate;
    }
  }
  return null;
}

/** True zero-guess generation: up to 150 verified attempts, then the fallback pool. Never returns an unverified board. */
export function generateBoard(spec: DifficultySpec, rng: RngLike, firstR: number, firstC: number): Board | null {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const candidate = sampleBoard(spec, rng, firstR, firstC);
    if (verifySolvable(candidate, firstR, firstC)) return candidate;
  }
  return fallbackBoard(spec, firstR, firstC);
}

export function dailyBoard(dateStr: string): Board {
  const spec = DIFFICULTIES.medium;
  const rng = Mulberry32.fromSeedString(dateStr);
  const board = generateBoard(spec, rng, DAILY_FIRST.r, DAILY_FIRST.c);
  if (board) return board;
  const fallback = fallbackBoard(spec, DAILY_FIRST.r, DAILY_FIRST.c);
  if (fallback) return fallback;
  // Last resort: keep drawing from the same seeded stream until a board verifies.
  for (;;) {
    const candidate = sampleBoard(spec, rng, DAILY_FIRST.r, DAILY_FIRST.c);
    if (verifySolvable(candidate, DAILY_FIRST.r, DAILY_FIRST.c)) return candidate;
  }
}
