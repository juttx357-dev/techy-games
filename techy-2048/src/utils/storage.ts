import type { BoardSize, ThemeId, Tile, UndoSnapshot } from '../engine/types';

const THEME_KEY = 'techy-2048:theme';
const BEST_KEY = 'techy-2048:best';
const CLASSIC_PREFIX = 'techy-2048:classic:';
const DAILY_KEY = 'techy-2048:daily';
const DAILY_OFFICIAL_KEY = 'techy-2048:daily-official';
const TRAINER_COMPLETED_KEY = 'techy-2048:trainer-completed';

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — app still works in-memory */
  }
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/* ---------------------------------- Theme ---------------------------------- */

export function getTheme(): ThemeId {
  const value = readJSON<unknown>(THEME_KEY, 'ivory');
  return value === 'slate' || value === 'sage' ? value : 'ivory';
}

export function setTheme(theme: ThemeId): void {
  writeJSON(THEME_KEY, theme);
}

/* ----------------------------------- Best ---------------------------------- */

export type BestBySize = Record<BoardSize, number>;

export function getBestBySize(): BestBySize {
  const value = readJSON<Partial<Record<string, unknown>>>(BEST_KEY, {});
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  return { 3: num(value[3]), 4: num(value[4]), 5: num(value[5]) };
}

export function setBestForSize(size: BoardSize, score: number): BestBySize {
  const best = getBestBySize();
  if (score > best[size]) best[size] = score;
  writeJSON(BEST_KEY, best);
  return best;
}

/* --------------------------------- Classic --------------------------------- */

export interface ClassicSave {
  tiles: Tile[];
  score: number;
  moves: number;
  undoStack: UndoSnapshot[];
  reached2048: boolean;
}

function isTileArray(value: unknown): value is Tile[] {
  return (
    Array.isArray(value) &&
    value.every(
      (t) =>
        typeof t === 'object' &&
        t !== null &&
        typeof (t as Tile).id === 'number' &&
        typeof (t as Tile).value === 'number',
    )
  );
}

export function loadClassic(size: BoardSize): ClassicSave | null {
  const value = readJSON<Partial<ClassicSave> | null>(`${CLASSIC_PREFIX}${size}`, null);
  if (!value || !isTileArray(value.tiles) || typeof value.score !== 'number') return null;
  return {
    tiles: value.tiles,
    score: value.score,
    moves: typeof value.moves === 'number' ? value.moves : 0,
    undoStack: Array.isArray(value.undoStack) ? value.undoStack : [],
    reached2048: value.reached2048 === true,
  };
}

export function storeClassic(size: BoardSize, save: ClassicSave): void {
  writeJSON(`${CLASSIC_PREFIX}${size}`, save);
}

/* ---------------------------------- Daily ---------------------------------- */

export interface DailySave {
  date: string;
  tiles: Tile[];
  score: number;
  moves: number;
  prngState: number;
  officialLocked: boolean;
  officialScore: number;
  reached2048: boolean;
}

export function loadDaily(date: string): DailySave | null {
  const value = readJSON<Partial<DailySave> | null>(DAILY_KEY, null);
  if (!value || value.date !== date || !isTileArray(value.tiles) || typeof value.prngState !== 'number') {
    return null;
  }
  return {
    date,
    tiles: value.tiles,
    score: typeof value.score === 'number' ? value.score : 0,
    moves: typeof value.moves === 'number' ? value.moves : 0,
    prngState: value.prngState,
    officialLocked: value.officialLocked === true,
    officialScore: typeof value.officialScore === 'number' ? value.officialScore : 0,
    reached2048: value.reached2048 === true,
  };
}

export function storeDaily(save: DailySave): void {
  writeJSON(DAILY_KEY, save);
}

export interface DailyOfficial {
  date: string;
  score: number;
  highest: number;
  moves: number;
  streak: number;
  /** Locked board snapshot so deleting the daily save cannot reset the attempt. */
  tiles?: Tile[];
  prngState?: number;
}

export function loadDailyOfficial(): DailyOfficial | null {
  const value = readJSON<Partial<DailyOfficial> | null>(DAILY_OFFICIAL_KEY, null);
  if (!value || typeof value.date !== 'string' || typeof value.score !== 'number') return null;
  return {
    date: value.date,
    score: value.score,
    highest: typeof value.highest === 'number' ? value.highest : 0,
    moves: typeof value.moves === 'number' ? value.moves : 0,
    streak: typeof value.streak === 'number' ? value.streak : 0,
    tiles: isTileArray(value.tiles) ? value.tiles : undefined,
    prngState: typeof value.prngState === 'number' ? value.prngState : undefined,
  };
}

export function storeDailyOfficial(record: DailyOfficial): void {
  writeJSON(DAILY_OFFICIAL_KEY, record);
}

/* --------------------------------- Trainer --------------------------------- */

export function getCompletedLessonIds(): string[] {
  const value = readJSON<unknown>(TRAINER_COMPLETED_KEY, []);
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

export function addCompletedLessonId(id: string): string[] {
  const current = getCompletedLessonIds();
  if (current.includes(id)) return current;
  const next = [...current, id];
  writeJSON(TRAINER_COMPLETED_KEY, next);
  return next;
}
