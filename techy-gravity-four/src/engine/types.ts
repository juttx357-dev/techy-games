export type Player = 1 | 2;
export type CellValue = Player | null;
export type ThemeId = 'ivory' | 'slate' | 'sage';
export type Variant = 'classic' | 'popout';
export type Mode = 'pvp' | 'ai';
export type AiDifficulty = 1 | 2 | 3 | 4;
export type HumanSideChoice = 1 | 2 | 'random';
export type DrawReason = 'board-full' | 'repetition' | null;

export type Move =
  | { kind: 'drop'; col: number }
  | { kind: 'pop'; col: number };

export interface GameState {
  grid: CellValue[][];
  nextTurn: Player;
  mode: Variant;
  winner: Player | 'D' | null;
  winningLine: [number, number][] | null;
  lastMove: Move | null;
  positionCounts: Record<string, number>;
  drawReason: DrawReason;
}

export type WinCondition =
  | { type: 'exact-move'; move: Move }
  | { type: 'win-in-one' }
  | { type: 'block-threat' }
  | { type: 'pop-out-win' };

export interface Scoreboard {
  p1: number;
  p2: number;
  D: number;
}

export interface VariantScores {
  classic: Scoreboard;
  popout: Scoreboard;
}

export interface MatchScores {
  pvp: VariantScores;
  ai: VariantScores;
}

export interface GameSettings {
  variant: Variant;
  mode: Mode;
  difficulty: AiDifficulty;
  humanChoice: HumanSideChoice;
  humanSide: Player;
}

export interface SavedGame {
  settings: GameSettings;
  state: GameState;
  past: GameState[];
  moves: Move[];
  gameId: number;
}
