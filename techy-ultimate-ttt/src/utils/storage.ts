import type { AiDifficulty, HumanSideChoice, MatchScores, Mode, SavedGame, ThemeId } from '../engine/types';

const PREFIX = 'techy-ultimate-ttt:';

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

export const EMPTY_SCORES: MatchScores = {
  pvp: { X: 0, O: 0, D: 0 },
  ai: { X: 0, O: 0, D: 0 },
};

function cleanScoreboard(value: unknown): { X: number; O: number; D: number } {
  const record = (value ?? {}) as { X?: unknown; O?: unknown; D?: unknown };
  return {
    X: typeof record.X === 'number' ? record.X : 0,
    O: typeof record.O === 'number' ? record.O : 0,
    D: typeof record.D === 'number' ? record.D : 0,
  };
}

export function getScores(): MatchScores {
  const stored = read<{ pvp?: unknown; ai?: unknown }>('scores', EMPTY_SCORES);
  return {
    pvp: cleanScoreboard(stored.pvp),
    ai: cleanScoreboard(stored.ai),
  };
}

export function setScores(scores: MatchScores): void {
  write('scores', scores);
}

export function getSavedGame(): SavedGame | null {
  const stored = read<SavedGame | null>('saved-game', null);
  if (!stored || !stored.state || !Array.isArray(stored.state.cells) || stored.state.cells.length !== 9 || !stored.settings) return null;
  return stored;
}

export function setSavedGame(game: SavedGame | null): void {
  write('saved-game', game);
}

export function getLastMode(): Mode {
  return read<string>('last-mode', 'ai') === 'pvp' ? 'pvp' : 'ai';
}

export function setLastMode(mode: Mode): void {
  write('last-mode', mode);
}

export function getDifficulty(): AiDifficulty {
  const value = read<number>('difficulty', 2);
  if (value === 1 || value === 2 || value === 3 || value === 4) return value;
  return 2;
}

export function setDifficulty(difficulty: AiDifficulty): void {
  write('difficulty', difficulty);
}

export function getHumanChoice(): HumanSideChoice {
  const value = read<string>('human-choice', 'X');
  if (value === 'O' || value === 'random' || value === 'X') return value;
  return 'X';
}

export function setHumanChoice(choice: HumanSideChoice): void {
  write('human-choice', choice);
}

export function getCompletedLessons(): string[] {
  const value = read<string[]>('lessons-completed', []);
  return Array.isArray(value) ? value : [];
}

export function setCompletedLessons(ids: string[]): void {
  write('lessons-completed', ids);
}
