import type { AiDifficulty, HumanSideChoice, MatchScores, Mode, SavedGame, ThemeId, Variant } from '../engine/types';

const PREFIX = 'techy-gravity-four:';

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
  pvp: {
    classic: { p1: 0, p2: 0, D: 0 },
    popout: { p1: 0, p2: 0, D: 0 },
  },
  ai: {
    classic: { p1: 0, p2: 0, D: 0 },
    popout: { p1: 0, p2: 0, D: 0 },
  },
};

function cleanBoard(value: unknown): { p1: number; p2: number; D: number } {
  const record = (value ?? {}) as { p1?: unknown; p2?: unknown; D?: unknown };
  return {
    p1: typeof record.p1 === 'number' ? record.p1 : 0,
    p2: typeof record.p2 === 'number' ? record.p2 : 0,
    D: typeof record.D === 'number' ? record.D : 0,
  };
}

function cleanVariantScores(value: unknown): { classic: { p1: number; p2: number; D: number }; popout: { p1: number; p2: number; D: number } } {
  const record = (value ?? {}) as { classic?: unknown; popout?: unknown };
  return {
    classic: cleanBoard(record.classic),
    popout: cleanBoard(record.popout),
  };
}

export function getScores(): MatchScores {
  const stored = read<{ pvp?: unknown; ai?: unknown }>('scores', EMPTY_SCORES);
  return {
    pvp: cleanVariantScores(stored.pvp),
    ai: cleanVariantScores(stored.ai),
  };
}

export function setScores(scores: MatchScores): void {
  write('scores', scores);
}

export function getSavedGame(): SavedGame | null {
  const stored = read<SavedGame | null>('saved-game', null);
  if (!stored || !stored.state || !Array.isArray(stored.state.grid) || stored.state.grid.length !== 6 || !stored.settings) return null;
  if (stored.state.winner === 'D' && stored.state.drawReason !== 'repetition' && stored.state.drawReason !== 'board-full') {
    stored.state.drawReason = stored.state.mode === 'popout' ? 'repetition' : 'board-full';
  }
  if (typeof stored.state.positionCounts !== 'object' || stored.state.positionCounts === null) {
    stored.state.positionCounts = {};
  }
  return stored;
}

export function setSavedGame(game: SavedGame | null): void {
  write('saved-game', game);
}

export function getLastVariant(): Variant {
  return read<string>('last-variant', 'classic') === 'popout' ? 'popout' : 'classic';
}

export function setLastVariant(variant: Variant): void {
  write('last-variant', variant);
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
  const value = read<string>('human-choice', '1');
  if (value === '2' || value === 'random') return value as HumanSideChoice;
  return 1;
}

export function setHumanChoice(choice: HumanSideChoice): void {
  write('human-choice', String(choice));
}

export function getCompletedLessons(): string[] {
  const value = read<string[]>('lessons-completed', []);
  return Array.isArray(value) ? value : [];
}

export function setCompletedLessons(ids: string[]): void {
  write('lessons-completed', ids);
}
