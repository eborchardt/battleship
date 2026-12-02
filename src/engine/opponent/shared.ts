import type { TargetGrid } from '../grid';
import { type Cell, allCells, inGrid } from '../types';

export function untried(target: TargetGrid): Cell[] {
  return allCells().filter((c) => !target.isTried(c));
}

/** Cells marked Hit whose Ship is not yet Sunk. */
export function unresolvedHits(target: TargetGrid): Cell[] {
  return allCells().filter((c) => target.markAt(c) === 'hit');
}

export function neighbors(cell: Cell): Cell[] {
  return [
    { col: cell.col - 1, row: cell.row },
    { col: cell.col + 1, row: cell.row },
    { col: cell.col, row: cell.row - 1 },
    { col: cell.col, row: cell.row + 1 },
  ].filter(inGrid);
}
