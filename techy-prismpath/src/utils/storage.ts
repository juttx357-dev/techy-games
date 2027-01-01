import type { DailyRecord, DailyStreak, LevelProgress, Mode, ThemeId } from '../engine/types';

const PREFIX = 'techy-prismpath:';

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

export const EMPTY_PROGRESS: LevelProgress = { completed: {}, unlocked: 1 };

export function getProgress(): LevelProgress {
  const stored = read<Partial<LevelProgress>>('progress', EMPTY_PROGRESS);
  const rawCompleted = stored.completed && typeof stored.completed === 'object' ? stored.completed : {};
  const completed: LevelProgress['completed'] = {};
  for (const [key, value] of Object.entries(rawCompleted)) {
    const record = value as { best?: unknown; star?: unknown } | null;
    if (record && typeof record.best === 'number' && Number.isFinite(record.best)) {
      completed[key] = { best: record.best, star: record.star === true };
    }
  }
  const unlocked = typeof stored.unlocked === 'number' ? Math.min(12, Math.max(1, stored.unlocked)) : 1;
  return { completed, unlocked };
}

export function setProgress(progress: LevelProgress): void {
  write('progress', progress);
}

export function getDailyRecord(): DailyRecord | null {
  const stored = read<DailyRecord | null>('daily-game', null);
  if (!stored || typeof stored.date !== 'string' || !stored.solution || typeof stored.solution !== 'object') return null;
  if (!Array.isArray(stored.grid) || stored.grid.length === 0) return null;
  const width = (stored.grid[0] as unknown[])?.length;
  if (!width || !stored.grid.every((row) => Array.isArray(row) && row.length === width)) return null;
  if (typeof stored.par !== 'number' || typeof stored.rotations !== 'number') return null;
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
  return read<string>('last-mode', 'levels') === 'daily' ? 'daily' : 'levels';
}

export function setLastMode(mode: Mode): void {
  write('last-mode', mode);
}

export function getCompletedLessons(): string[] {
  const value = read<string[]>('lessons-completed', []);
  return Array.isArray(value) ? value : [];
}

export function setCompletedLessons(ids: string[]): void {
  write('lessons-completed', ids);
}
