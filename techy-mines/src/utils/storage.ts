import type { Board } from '../engine/mines';
import type { BestTimes, DailyResult, DailyStreak, DifficultyId, GameStatus, Mode, ThemeId } from '../engine/types';

const PREFIX = 'techy-mines:';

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

export const EMPTY_BEST_TIMES: BestTimes = { easy: null, medium: null, hard: null };

function cleanTime(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

export function getBestTimes(): BestTimes {
  const stored = read<{ easy?: unknown; medium?: unknown; hard?: unknown }>('best-times', EMPTY_BEST_TIMES);
  return {
    easy: cleanTime(stored.easy),
    medium: cleanTime(stored.medium),
    hard: cleanTime(stored.hard),
  };
}

export function setBestTimes(best: BestTimes): void {
  write('best-times', best);
}

export interface DailyRecord {
  date: string;
  board: Board;
  status: GameStatus;
  elapsedSeconds: number;
  hintsUsed: number;
  result: DailyResult | null;
}

export function getDailyRecord(): DailyRecord | null {
  const stored = read<DailyRecord | null>('daily-game', null);
  if (!stored || typeof stored.date !== 'string' || !stored.board || !Array.isArray(stored.board.cells)) return null;
  return stored;
}

export function setDailyRecord(record: DailyRecord | null): void {
  write('daily-game', record);
}

export function getDailyStreak(): DailyStreak {
  const stored = read<Partial<DailyStreak>>('daily-streak', { count: 0, lastDate: null });
  return {
    count: typeof stored.count === 'number' ? stored.count : 0,
    lastDate: typeof stored.lastDate === 'string' ? stored.lastDate : null,
  };
}

export function setDailyStreak(streak: DailyStreak): void {
  write('daily-streak', streak);
}

export function getLastMode(): Mode {
  return read<string>('last-mode', 'classic') === 'daily' ? 'daily' : 'classic';
}

export function setLastMode(mode: Mode): void {
  write('last-mode', mode);
}

export function getLastDifficulty(): DifficultyId {
  const value = read<string>('last-difficulty', 'easy');
  if (value === 'medium' || value === 'hard' || value === 'easy') return value;
  return 'easy';
}

export function setLastDifficulty(difficulty: DifficultyId): void {
  write('last-difficulty', difficulty);
}

export function getCompletedLessons(): string[] {
  const value = read<string[]>('lessons-completed', []);
  return Array.isArray(value) ? value : [];
}

export function setCompletedLessons(ids: string[]): void {
  write('lessons-completed', ids);
}
