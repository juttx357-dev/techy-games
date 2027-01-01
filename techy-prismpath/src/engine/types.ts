export type Dir = 0 | 1 | 2 | 3; // 0 = N, 1 = E, 2 = S, 3 = W
export type BeamColor = 'amber' | 'sky' | 'rose';
export type ThemeId = 'ivory' | 'slate' | 'sage';
export type Mode = 'levels' | 'daily';
export type Tier = 'Intro' | 'Splitters' | 'Colors & Filters';

export type Tile =
  | { kind: 'empty' }
  | { kind: 'wall' }
  | { kind: 'emitter'; dir: Dir; color: BeamColor }
  | { kind: 'mirror'; orientation: 0 | 1; locked?: boolean }
  | { kind: 'splitter'; orientation: 0 | 1; locked?: boolean }
  | { kind: 'filter'; color: BeamColor }
  | { kind: 'target'; color: BeamColor | 'any' };

export type Grid = Tile[][];

export interface Level {
  id: number;
  name: string;
  tier: Tier;
  grid: Grid;
  par: number;
  solution: Record<string, number>;
}

export interface Lesson {
  id: string;
  title: string;
  subtitle: string;
  intro: string;
  hint: string;
  successText: string;
  grid: Grid;
  par: number;
  solution: Record<string, number>;
}

export interface LevelRecord {
  best: number;
  star: boolean;
}

export interface LevelProgress {
  completed: Record<string, LevelRecord>;
  unlocked: number;
}

export interface DailyResult {
  rotations: number;
  par: number;
  hintsUsed: number;
  noHint: boolean;
}

export interface DailyRecord {
  date: string;
  grid: Grid;
  solution: Record<string, number>;
  par: number;
  templateId: number;
  rotations: number;
  hintsUsed: number;
  result: DailyResult | null;
}

export interface DailyStreak {
  count: number;
  lastDate: string | null;
}
