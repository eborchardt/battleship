import { SHIP_LENGTH } from '../fleet';
import type { TargetGrid } from '../grid';
import { type Cell, type Rng, cellKey, inGrid, pick } from '../types';
import { neighbors, unresolvedHits, untried } from './shared';

const AXES = [
  [1, 0],
  [0, 1],
] as const;

/** Untried Cells just past each end of a run of two or more Hits. */
function lineCandidates(target: TargetGrid, hits: Cell[]): Cell[] {
  const hitKeys = new Set(hits.map(cellKey));
  const out: Cell[] = [];
  for (const h of hits) {
    for (const [dc, dr] of AXES) {
      if (!hitKeys.has(cellKey({ col: h.col + dc, row: h.row + dr }))) continue;
      for (const sign of [-1, 1]) {
        let c: Cell = h;
        while (hitKeys.has(cellKey(c))) c = { col: c.col + sign * dc, row: c.row + sign * dr };
        if (inGrid(c) && !target.isTried(c)) out.push(c);
      }
    }
  }
  return out;
}

/**
 * Normal: hunt and target. With unresolved Hits it extends a line of Hits, or
 * tries the neighbors of a lone Hit. Otherwise it hunts on a checkerboard
 * spaced by the shortest remaining Ship.
 */
export function chooseNormal(target: TargetGrid, rng: Rng): Cell {
  const hits = unresolvedHits(target);
  if (hits.length > 0) {
    const line = lineCandidates(target, hits);
    if (line.length > 0) return pick(line, rng);
    const adjacent = hits.flatMap(neighbors).filter((c) => !target.isTried(c));
    if (adjacent.length > 0) return pick(adjacent, rng);
  }
  const open = untried(target);
  const step = Math.min(...target.remainingClasses().map((c) => SHIP_LENGTH[c]));
  const parity = open.filter((c) => (c.col + c.row) % step === 0);
  return pick(parity.length > 0 ? parity : open, rng);
}
