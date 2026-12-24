import type { Color } from 'chess.js';
import type { Difficulty } from '../engine/search';

export type BoardThemeId = 'green' | 'mono' | 'brown';

const THEME_KEY = 'chess-studio:board-theme';
const COMPLETED_KEY = 'chess-academy:completed-lessons';
const GAME_SAVE_KEY = 'techy-chess:game-save';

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
    /* storage unavailable (private mode) — app still works in-memory */
  }
}

export function getBoardTheme(): BoardThemeId {
  const value = readJSON<unknown>(THEME_KEY, 'green');
  return value === 'mono' || value === 'brown' ? value : 'green';
}

export function setBoardTheme(theme: BoardThemeId): void {
  writeJSON(THEME_KEY, theme);
}

export function getCompletedLessonIds(): string[] {
  const value = readJSON<unknown>(COMPLETED_KEY, []);
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

export function addCompletedLessonId(id: string): string[] {
  const current = getCompletedLessonIds();
  const next = current.includes(id) ? current : [...current, id];
  if (!current.includes(id)) writeJSON(COMPLETED_KEY, next);
  return next;
}

/**
 * In-progress game persistence: leaving to Hub/Trainer or reloading the page
 * restores the position, clocks and settings instead of losing the game.
 */
export interface GameSave {
  version: 1;
  sans: string[];
  fen: string;
  mode: 'pvp' | 'robot';
  robotChoice: Color | 'random';
  playerColor: Color;
  difficulty: Difficulty;
  clockId: string;
  clocks: { w: number; b: number };
  orientation: Color;
  resignedBy: Color | null;
  timedOut: Color | null;
}

export function loadGameSave(): GameSave | null {
  const value = readJSON<unknown>(GAME_SAVE_KEY, null);
  if (typeof value !== 'object' || value === null) return null;
  const save = value as Partial<GameSave>;
  if (
    save.version !== 1 ||
    !Array.isArray(save.sans) ||
    typeof save.fen !== 'string' ||
    (save.mode !== 'pvp' && save.mode !== 'robot') ||
    (save.playerColor !== 'w' && save.playerColor !== 'b') ||
    typeof save.clockId !== 'string' ||
    typeof save.clocks !== 'object' ||
    save.clocks === null
  ) {
    return null;
  }
  const w = (save.clocks as { w?: unknown }).w;
  const b = (save.clocks as { b?: unknown }).b;
  if (typeof w !== 'number' || typeof b !== 'number') return null;
  return save as GameSave;
}

export function storeGameSave(save: GameSave): void {
  writeJSON(GAME_SAVE_KEY, save);
}
