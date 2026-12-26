import { WORDS, WORD_SET } from '../data/words';
import type { Difficulty, GeneratedLevel } from './types';
import { Mulberry32 } from './prng';

export interface Rng {
  next(): number;
}

export const PAR_RANGES: Record<Difficulty, readonly [number, number]> = {
  easy: [3, 4],
  medium: [5, 6],
  hard: [7, 9],
};

export function isWord(word: string): boolean {
  return WORD_SET.has(word);
}

export function canonicalPair(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

function wildcardKey(word: string, pos: number): string {
  return `${word.slice(0, pos)}*${word.slice(pos + 1)}`;
}

const ADJACENCY: Map<string, string[]> = buildAdjacency();

function buildAdjacency(): Map<string, string[]> {
  const buckets = new Map<string, string[]>();
  for (const word of WORDS) {
    for (let p = 0; p < 4; p += 1) {
      const key = wildcardKey(word, p);
      const bucket = buckets.get(key);
      if (bucket) bucket.push(word);
      else buckets.set(key, [word]);
    }
  }
  const adjacency = new Map<string, string[]>();
  for (const word of WORDS) {
    const found = new Set<string>();
    for (let p = 0; p < 4; p += 1) {
      const bucket = buckets.get(wildcardKey(word, p)) ?? [];
      for (const other of bucket) {
        if (other !== word) found.add(other);
      }
    }
    adjacency.set(word, [...found].sort());
  }
  return adjacency;
}

export function neighbors(word: string): string[] {
  return ADJACENCY.get(word) ?? [];
}

export function bfsDistances(from: string): Map<string, number> {
  const dist = new Map<string, number>([[from, 0]]);
  const queue: string[] = [from];
  let head = 0;
  while (head < queue.length) {
    const current = queue[head] as string;
    head += 1;
    const d = dist.get(current) as number;
    for (const next of neighbors(current)) {
      if (!dist.has(next)) {
        dist.set(next, d + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

export function distanceBetween(a: string, b: string): number {
  if (a === b) return 0;
  return bfsDistances(a).get(b) ?? -1;
}

export function shortestPath(from: string, to: string): string[] | null {
  if (!isWord(from) || !isWord(to)) return null;
  if (from === to) return [from];
  const parent = new Map<string, string>([[from, from]]);
  const queue: string[] = [from];
  let head = 0;
  while (head < queue.length) {
    const current = queue[head] as string;
    head += 1;
    for (const next of neighbors(current)) {
      if (!parent.has(next)) {
        parent.set(next, current);
        if (next === to) {
          const path: string[] = [to];
          let cursor = to;
          while (cursor !== from) {
            cursor = parent.get(cursor) as string;
            path.unshift(cursor);
          }
          return path;
        }
        queue.push(next);
      }
    }
  }
  return null;
}

let cachedComponent: string[] | null = null;

export function largestComponent(): string[] {
  if (cachedComponent) return cachedComponent;
  const seen = new Set<string>();
  let best: string[] = [];
  for (const start of WORDS) {
    if (seen.has(start)) continue;
    const component: string[] = [];
    const queue: string[] = [start];
    seen.add(start);
    let head = 0;
    while (head < queue.length) {
      const current = queue[head] as string;
      head += 1;
      component.push(current);
      for (const next of neighbors(current)) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    if (component.length > best.length) best = component;
  }
  best.sort();
  cachedComponent = best;
  return best;
}

export function differentByOne(a: string, b: string): boolean {
  if (a.length !== 4 || b.length !== 4) return false;
  let diff = 0;
  for (let i = 0; i < 4; i += 1) {
    if (a[i] !== b[i]) diff += 1;
  }
  return diff === 1;
}

export type ValidateError = 'not-word' | 'duplicate' | 'one-letter';

export function validateStep(previous: string, candidate: string, used: ReadonlySet<string>): ValidateError | null {
  if (!isWord(candidate)) return 'not-word';
  if (used.has(candidate)) return 'duplicate';
  if (!differentByOne(previous, candidate)) return 'one-letter';
  return null;
}

export function hintNext(current: string, target: string, used: ReadonlySet<string>): string | null {
  const distToTarget = bfsDistances(target);
  const options = neighbors(current);
  let bestUnused: string | null = null;
  let bestUnusedDist = Number.POSITIVE_INFINITY;
  let bestAny: string | null = null;
  let bestAnyDist = Number.POSITIVE_INFINITY;
  for (const option of options) {
    const d = distToTarget.get(option) ?? Number.POSITIVE_INFINITY;
    if (d < bestAnyDist) {
      bestAnyDist = d;
      bestAny = option;
    }
    if (!used.has(option) && d < bestUnusedDist) {
      bestUnusedDist = d;
      bestUnused = option;
    }
  }
  return bestUnused ?? bestAny;
}

export interface GenerateOptions {
  difficulty: Difficulty;
  rng: Rng;
  excludePairs?: ReadonlySet<string>;
}

export function generateLevel(options: GenerateOptions): GeneratedLevel | null {
  const { difficulty, rng } = options;
  const exclude = options.excludePairs ?? new Set<string>();
  const [minPar, maxPar] = PAR_RANGES[difficulty];
  const component = largestComponent();
  if (component.length < 2) return null;

  let fallback: { start: string; target: string; dist: number } | null = null;

  for (let attempt = 0; attempt < 200; attempt += 1) {
    const startIndex = Math.floor(rng.next() * component.length) % component.length;
    const start = component[startIndex] as string;
    const dist = bfsDistances(start);
    const candidates: string[] = [];
    for (const target of component) {
      if (target === start) continue;
      const d = dist.get(target);
      if (d === undefined) continue;
      if (exclude.has(canonicalPair(start, target))) continue;
      if (!fallback || d > fallback.dist) {
        fallback = { start, target, dist: d };
      }
      if (d >= minPar && d <= maxPar) candidates.push(target);
    }
    if (candidates.length > 0) {
      const pick = candidates[Math.floor(rng.next() * candidates.length) % candidates.length] as string;
      const par = dist.get(pick) as number;
      const path = shortestPath(start, pick);
      if (path) return { start, target: pick, par, shortestPath: path };
    }
  }

  if (fallback) {
    const path = shortestPath(fallback.start, fallback.target);
    if (path) {
      return { start: fallback.start, target: fallback.target, par: fallback.dist, shortestPath: path };
    }
  }
  return null;
}

export function dailyLevel(dateString: string): GeneratedLevel {
  const rng = Mulberry32.fromSeedString(dateString);
  const level = generateLevel({ difficulty: 'medium', rng, excludePairs: new Set<string>() });
  if (!level) {
    const fallback: GeneratedLevel = {
      start: 'COLD',
      target: 'WARM',
      par: 4,
      shortestPath: ['COLD', 'CORD', 'CARD', 'WARD', 'WARM'],
    };
    return fallback;
  }
  return level;
}
