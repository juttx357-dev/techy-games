export type Difficulty = 'easy' | 'medium' | 'hard';
export type ThemeId = 'ivory' | 'slate' | 'sage';
export type RunStatus = 'playing' | 'solved' | 'gaveup';
export type Mode = 'endless' | 'daily';
export interface GeneratedLevel {
  start: string;
  target: string;
  par: number;
  shortestPath: string[];
}
export interface ActiveRun {
  start: string;
  target: string;
  par: number;
  ladder: string[];
  tiles: string[];
  cursor: number;
  hintsUsed: number;
  status: RunStatus;
  revealedPath: string[] | null;
}
