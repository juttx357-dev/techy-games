export type Player = 'X' | 'O';
export type CellValue = Player | null;
export type ThemeId = 'ivory' | 'slate' | 'sage';
export type Mode = 'pvp' | 'ai';
export type AiDifficulty = 1 | 2 | 3 | 4;
export type HumanSideChoice = 'X' | 'O' | 'random';

export interface GameState {
  cells: CellValue[];
  nextTurn: Player;
  winner: Player | 'D' | null;
  winningLine: number[] | null;
  lastMove: { cell: number } | null;
}

export interface MoveRef {
  cell: number;
  player: Player;
}

export type DrillGoal =
  | { type: 'exact-move'; cell: number }
  | { type: 'winning-move' }
  | { type: 'blocking-move' };

export interface Scoreboard {
  X: number;
  O: number;
  D: number;
}

export interface MatchScores {
  pvp: Scoreboard;
  ai: Scoreboard;
}

export interface GameSettings {
  mode: Mode;
  difficulty: AiDifficulty;
  humanChoice: HumanSideChoice;
  humanSide: Player;
}

export interface SavedGame {
  settings: GameSettings;
  state: GameState;
  past: GameState[];
  moves: MoveRef[];
  gameId: number;
}
