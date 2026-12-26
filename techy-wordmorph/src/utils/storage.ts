import type { ActiveRun, Difficulty, Mode, ThemeId } from '../engine/types';

const PREFIX = 'techy-wordmorph:';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // storage unavailable; progress simply will not persist
  }
}

export function getTheme(): ThemeId {
  const value = read<string>('theme', 'ivory');
  if (value === 'slate' || value === 'sage' || value === 'ivory') return value;
  return 'ivory';
}

export function setTheme(theme: ThemeId): void {
  write('theme', theme);
}

export interface Progress {
  solvedCount: number;
  bestParStreak: number;
  playedPairs: string[];
  playedByDifficulty: Record<Difficulty, string[]>;
}

export const EMPTY_PROGRESS: Progress = {
  solvedCount: 0,
  bestParStreak: 0,
  playedPairs: [],
  playedByDifficulty: { easy: [], medium: [], hard: [] },
};

export function getProgress(): Progress {
  const stored = read<Partial<Progress>>('progress', EMPTY_PROGRESS);
  return {
    solvedCount: typeof stored.solvedCount === 'number' ? stored.solvedCount : 0,
    bestParStreak: typeof stored.bestParStreak === 'number' ? stored.bestParStreak : 0,
    playedPairs: Array.isArray(stored.playedPairs) ? stored.playedPairs : [],
    playedByDifficulty: {
      easy: Array.isArray(stored.playedByDifficulty?.easy) ? stored.playedByDifficulty.easy : [],
      medium: Array.isArray(stored.playedByDifficulty?.medium) ? stored.playedByDifficulty.medium : [],
      hard: Array.isArray(stored.playedByDifficulty?.hard) ? stored.playedByDifficulty.hard : [],
    },
  };
}

export function setProgress(progress: Progress): void {
  write('progress', progress);
}

export function getEndlessRun(): ActiveRun | null {
  return read<ActiveRun | null>('endless-run', null);
}

export function setEndlessRun(run: ActiveRun | null): void {
  write('endless-run', run);
}

export interface DailyResult {
  outcome: 'solved' | 'gaveup';
  steps: number;
  hintsUsed: number;
  exactPar: boolean;
}

export interface DailyRecord {
  date: string;
  run: ActiveRun | null;
  result: DailyResult | null;
}

export function getDaily(): DailyRecord | null {
  return read<DailyRecord | null>('daily', null);
}

export function setDaily(record: DailyRecord | null): void {
  write('daily', record);
}

export function getCompletedLessons(): string[] {
  const value = read<string[]>('lessons-completed', []);
  return Array.isArray(value) ? value : [];
}

export function setCompletedLessons(ids: string[]): void {
  write('lessons-completed', ids);
}

export function getLastMode(): Mode {
  return read<string>('last-mode', 'endless') === 'daily' ? 'daily' : 'endless';
}

export function setLastMode(mode: Mode): void {
  write('last-mode', mode);
}

export function getLastDifficulty(): Difficulty {
  const value = read<string>('last-difficulty', 'medium');
  if (value === 'easy' || value === 'hard' || value === 'medium') return value;
  return 'medium';
}

export function setLastDifficulty(difficulty: Difficulty): void {
  write('last-difficulty', difficulty);
}
