import type { TargetGrid } from '../grid';
import { type Cell, type Rng, pick } from '../types';
import { untried } from './shared';

/** Easy: a random untried Cell. */
export function chooseEasy(target: TargetGrid, rng: Rng): Cell {
  return pick(untried(target), rng);
}
