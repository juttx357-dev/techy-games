import { LEVELS } from '../data/levels';
import type { Level } from './types';
import { Mulberry32 } from './prng';
import { applySolution, bruteMinFlips, cloneGrid, orientationsOf, rotatableKeys, trace } from './rayTracer';

const TEMPLATE_IDS = [7, 8, 10, 11, 12];

export interface DailyPuzzle extends Level {
  templateId: number;
}

function templateById(id: number): Level {
  const found = LEVELS.find((level) => level.id === id);
  if (!found) throw new Error(`daily template ${id} missing`);
  return found;
}

/**
 * The global Daily Prism: pick a curated template and freshly scramble its
 * rotatable tiles from the UTC-date seed. The scrambled start is guaranteed
 * unsolved (and therefore distinct from the solution), and par is the exact
 * brute-forced minimum. Fully deterministic for a given date string.
 */
export function dailyPuzzle(dateStr: string): DailyPuzzle {
  const rng = Mulberry32.fromSeedString(dateStr);
  const template = templateById(TEMPLATE_IDS[Math.floor(rng.next() * TEMPLATE_IDS.length)] as number);
  const keys = rotatableKeys(template.grid);
  const solution = orientationsOf(applySolution(template.grid, template.solution));

  for (let attempt = 0; attempt < 200; attempt += 1) {
    const record: Record<string, number> = {};
    let flips = 0;
    for (const key of keys) {
      const solvedOrientation = solution[key] as number;
      const shouldFlip = rng.next() < 0.65;
      record[key] = shouldFlip ? 1 - solvedOrientation : solvedOrientation;
      if (shouldFlip) flips += 1;
    }
    if (flips < 2) {
      for (const key of keys.slice(0, 2)) {
        record[key] = 1 - (record[key] as number);
      }
    }
    const scrambled = applySolution(cloneGrid(template.grid), record);
    if (trace(scrambled).won) continue;
    const par = bruteMinFlips(scrambled);
    if (par === null || par < 2) continue;
    return {
      ...template,
      id: 0,
      templateId: template.id,
      name: 'Daily Prism',
      grid: scrambled,
      par,
      solution,
    };
  }
  // Practically unreachable: templates have few rotatables and most scrambles lose.
  const fallbackGrid = cloneGrid(template.grid);
  return { ...template, id: 0, templateId: template.id, name: 'Daily Prism', grid: fallbackGrid, par: template.par, solution };
}
