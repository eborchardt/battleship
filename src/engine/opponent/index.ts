import type { TargetGrid } from '../grid';
import type { Cell, Difficulty, Rng } from '../types';
import { chooseEasy } from './easy';
import { chooseHard } from './hard';
import { chooseNormal } from './normal';

export type Strategy = (target: TargetGrid, rng: Rng) => Cell;

const STRATEGIES: Record<Difficulty, Strategy> = { easy: chooseEasy, normal: chooseNormal, hard: chooseHard };

/** The Computer Opponent's next Shot. It reads only its own Target Grid. */
export function chooseShot(difficulty: Difficulty, target: TargetGrid, rng: Rng): Cell {
  return STRATEGIES[difficulty](target, rng);
}
