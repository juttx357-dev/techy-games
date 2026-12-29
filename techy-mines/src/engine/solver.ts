import type { Board } from './mines';
import { indexOf, neighborIndices } from './mines';

export type HintStep =
  | { action: 'reveal' | 'flag'; r: number; c: number; reason: string }
  | { action: 'unflag'; r: number; c: number; reason: string };

interface Knowledge {
  width: number;
  height: number;
  mineCount: number;
  numbers: Int32Array;
  revealed: boolean[];
  flagged: boolean[];
}

interface Deduction {
  action: 'reveal' | 'flag';
  idx: number;
  reason: string;
}

interface Constraint {
  idx: number;
  vars: number[];
  rem: number;
}

function knowledgeFromBoard(board: Board): Knowledge {
  const total = board.width * board.height;
  const numbers = new Int32Array(total);
  const revealed = new Array<boolean>(total).fill(false);
  const flagged = new Array<boolean>(total).fill(false);
  board.cells.forEach((cell, idx) => {
    flagged[idx] = cell.flagged;
    if (cell.revealed) {
      revealed[idx] = true;
      numbers[idx] = cell.adjacent;
    }
  });
  return { width: board.width, height: board.height, mineCount: board.mineCount, numbers, revealed, flagged };
}

function constraintsOf(k: Knowledge): Constraint[] {
  const neighbors = neighborIndices(k.width, k.height);
  const constraints: Constraint[] = [];
  for (let idx = 0; idx < k.revealed.length; idx += 1) {
    if (!k.revealed[idx]) continue;
    const vars: number[] = [];
    let flaggedCount = 0;
    for (const n of neighbors[idx] as number[]) {
      if (k.flagged[n]) flaggedCount += 1;
      else if (!k.revealed[n]) vars.push(n);
    }
    if (vars.length > 0) {
      constraints.push({ idx, vars, rem: (k.numbers[idx] as number) - flaggedCount });
    }
  }
  return constraints;
}

function isSubset(a: number[], b: number[]): boolean {
  const setB = new Set(b);
  return a.every((v) => setB.has(v));
}

/**
 * One certain deduction from current knowledge, by rules in order:
 * single-cell counting, subset/difference, then the global mine count.
 * Knowledge only ever consults numbers of revealed cells.
 */
function findDeduction(k: Knowledge): Deduction | null {
  const constraints = constraintsOf(k);

  for (const con of constraints) {
    if (con.rem === 0) {
      return { action: 'reveal', idx: con.vars[0] as number, reason: 'Safe — every mine around this clue is already flagged.' };
    }
  }
  for (const con of constraints) {
    if (con.rem === con.vars.length) {
      return { action: 'flag', idx: con.vars[0] as number, reason: 'Mine — this clue has no other hidden tiles left for its remaining mines.' };
    }
  }

  const rowOf = (idx: number) => Math.floor(idx / k.width);
  const colOf = (idx: number) => idx % k.width;
  for (const a of constraints) {
    for (const b of constraints) {
      if (a === b) continue;
      if (Math.abs(rowOf(a.idx) - rowOf(b.idx)) > 2 || Math.abs(colOf(a.idx) - colOf(b.idx)) > 2) continue;
      if (a.vars.length >= b.vars.length) continue;
      if (!isSubset(a.vars, b.vars)) continue;
      const setA = new Set(a.vars);
      const diff = b.vars.filter((v) => !setA.has(v));
      if (diff.length === 0) continue;
      const diffRem = b.rem - a.rem;
      if (diffRem === 0) {
        return { action: 'reveal', idx: diff[0] as number, reason: 'Safe by subset — comparing two neighbouring clues leaves no mine here.' };
      }
      if (diffRem === diff.length) {
        return { action: 'flag', idx: diff[0] as number, reason: 'Mine by subset — comparing two neighbouring clues forces a mine here.' };
      }
    }
  }

  const flaggedCount = k.flagged.filter(Boolean).length;
  const hidden: number[] = [];
  for (let idx = 0; idx < k.revealed.length; idx += 1) {
    if (!k.revealed[idx] && !k.flagged[idx]) hidden.push(idx);
  }
  const minesLeft = k.mineCount - flaggedCount;
  if (hidden.length > 0 && minesLeft === 0) {
    return { action: 'reveal', idx: hidden[0] as number, reason: 'Safe — every remaining mine is already flagged.' };
  }
  if (hidden.length > 0 && minesLeft === hidden.length) {
    return { action: 'flag', idx: hidden[0] as number, reason: 'Mine — every remaining hidden tile must be a mine.' };
  }
  return null;
}

function simReveal(k: Knowledge, startIdx: number): void {
  const neighbors = neighborIndices(k.width, k.height);
  const stack: number[] = [startIdx];
  while (stack.length > 0) {
    const idx = stack.pop() as number;
    if (k.revealed[idx] || k.flagged[idx]) continue;
    k.revealed[idx] = true;
    if ((k.numbers[idx] as number) === 0) {
      for (const next of neighbors[idx] as number[]) {
        if (!k.revealed[next] && !k.flagged[next]) stack.push(next);
      }
    }
  }
}

/**
 * Blind solvability proof. Decisions are made purely from revealed numbers,
 * flags placed by deduction, and the total mine count — the true mine layout
 * is consulted only to (a) supply numbers for cells the simulation reveals,
 * which is exactly the information a player sees, and (b) fail the proof if a
 * deduction would ever reveal a mine. Solved means every safe cell is open,
 * checked by count so no per-cell mine inspection is needed.
 */
export function verifySolvable(board: Board, firstR: number, firstC: number): boolean {
  // Numbers come from the true board, but findDeduction/simReveal only ever
  // consult the number of a cell once the simulation has revealed it.
  const numbers = new Int32Array(board.width * board.height);
  board.cells.forEach((cell, idx) => { numbers[idx] = cell.adjacent; });
  const k: Knowledge = {
    width: board.width,
    height: board.height,
    mineCount: board.mineCount,
    numbers,
    revealed: new Array<boolean>(board.width * board.height).fill(false),
    flagged: new Array<boolean>(board.width * board.height).fill(false),
  };
  const total = board.width * board.height;
  const startIdx = indexOf(board.width, firstR, firstC);
  if (board.cells[startIdx]?.isMine) return false;
  simReveal(k, startIdx);

  const target = total - board.mineCount;
  const revealedCount = () => k.revealed.filter(Boolean).length;
  let guard = 0;
  while (revealedCount() < target && guard < total * 2 + 16) {
    guard += 1;
    const deduction = findDeduction(k);
    if (!deduction) break;
    if (deduction.action === 'flag') {
      k.flagged[deduction.idx] = true;
    } else {
      if (board.cells[deduction.idx]?.isMine) return false;
      simReveal(k, deduction.idx);
    }
  }
  return revealedCount() === target;
}

/**
 * One helpful step for a live player. Incorrect flags are called out first so
 * a hint can never lean on a bad flag; otherwise the next certain deduction.
 */
export function getHintForPlayer(board: Board): HintStep | null {
  for (const cell of board.cells) {
    if (cell.flagged && !cell.isMine) {
      return { action: 'unflag', r: cell.r, c: cell.c, reason: 'Recheck this flag — it is not a mine.' };
    }
  }
  const k = knowledgeFromBoard(board);
  const deduction = findDeduction(k);
  if (!deduction) return null;
  return {
    action: deduction.action,
    r: Math.floor(deduction.idx / board.width),
    c: deduction.idx % board.width,
    reason: deduction.reason,
  };
}
