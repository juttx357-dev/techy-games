export type Direction = 'left' | 'right' | 'up' | 'down';

export type BoardSize = 3 | 4 | 5;

export type ThemeId = 'ivory' | 'slate' | 'sage';

export interface Tile {
  id: number;
  row: number;
  col: number;
  value: number;
  isNew: boolean;
  justMerged: boolean;
  /** Ghost half of a merge: slides into place with its original id, pruned after 140ms. */
  removing?: boolean;
}

export interface SlideResult {
  /** Render tiles, including removing ghosts and the just-merged tiles. */
  tiles: Tile[];
  /** Logical board after the move (no ghosts) — spawn happens on this. */
  logicalTiles: Tile[];
  moved: boolean;
  gained: number;
  maxMergedValue: number;
}

export interface UndoSnapshot {
  tiles: Tile[];
  score: number;
  moves: number;
}
