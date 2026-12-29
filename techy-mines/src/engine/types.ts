export type ThemeId = 'ivory' | 'slate' | 'sage';
export type Mode = 'classic' | 'daily';
export type DifficultyId = 'easy' | 'medium' | 'hard';
export type GameStatus = 'ready' | 'playing' | 'won' | 'lost';

export type WinCondition =
  | { type: 'flag-all'; targets: [number, number][] }
  | { type: 'reveal-all'; targets: [number, number][] }
  | { type: 'flag-and-reveal'; flags: [number, number][]; reveals: [number, number][] }
  | { type: 'chord-clear'; r: number; c: number };

export interface BestTimes {
  easy: number | null;
  medium: number | null;
  hard: number | null;
}

export interface DailyResult {
  outcome: 'won' | 'lost';
  seconds: number;
  hintsUsed: number;
  noHint: boolean;
}

export interface DailyStreak {
  count: number;
  lastDate: string | null;
}
