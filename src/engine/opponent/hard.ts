import { SHIP_LENGTH } from '../fleet';
import type { TargetGrid } from '../grid';
import { type Cell, type Rng, GRID_SIZE, pick } from '../types';
import { unresolvedHits, untried } from './shared';

const HIT_WEIGHT = 50;

/**
 * Hard: probability density. Every Placement of each remaining Ship that avoids
 * Misses and Sunk Cells adds weight to the untried Cells it covers. While Hits
 * are unresolved only Placements through them count, weighted by how many they
 * cover, so it finishes the Ships it has found.
 */
export function chooseHard(target: TargetGrid, rng: Rng): Cell {
  const score = new Float64Array(GRID_SIZE * GRID_SIZE);
  const hasHits = unresolvedHits(target).length > 0;

  for (const shipClass of target.remainingClasses()) {
    const len = SHIP_LENGTH[shipClass];
    for (const horizontal of [true, false]) {
      const maxRow = GRID_SIZE - (horizontal ? 1 : len);
      const maxCol = GRID_SIZE - (horizontal ? len : 1);
      for (let row = 0; row <= maxRow; row++) {
        for (let col = 0; col <= maxCol; col++) {
          let hitsCovered = 0;
          let blocked = false;
          for (let i = 0; i < len && !blocked; i++) {
            const mark = target.markAt(horizontal ? { col: col + i, row } : { col, row: row + i });
            if (mark === 'miss' || mark === 'sunk') blocked = true;
            else if (mark === 'hit') hitsCovered++;
          }
          if (blocked || (hasHits && hitsCovered === 0)) continue;
          const weight = hasHits ? HIT_WEIGHT ** hitsCovered : 1;
          for (let i = 0; i < len; i++) {
            const c = horizontal ? col + i : col;
            const r = horizontal ? row : row + i;
            score[r * GRID_SIZE + c]! += weight;
          }
        }
      }
    }
  }

  const open = untried(target);
  let best = 0;
  let bestCells: Cell[] = [];
  for (const c of open) {
    const s = score[c.row * GRID_SIZE + c.col]!;
    if (s > best) {
      best = s;
      bestCells = [c];
    } else if (s === best && s > 0) bestCells.push(c);
  }
  return pick(bestCells.length > 0 ? bestCells : open, rng);
}
