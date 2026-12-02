import {
  type Difficulty,
  OceanGrid,
  type Rng,
  type Ship,
  TargetGrid,
  cellKey,
  chooseShot,
  parseCell,
  randomFleet,
  seededRng,
} from '../src/engine';

/** Plays one Computer Opponent against a Fleet until all Sunk; returns the Shot count. */
function shotsToSink(difficulty: Difficulty, fleet: Ship[], rng: Rng): number {
  const ocean = new OceanGrid(fleet);
  const target = new TargetGrid();
  const seen = new Set<string>();
  let shots = 0;
  while (!ocean.allSunk()) {
    const cell = chooseShot(difficulty, target, rng);
    const key = cellKey(cell);
    if (seen.has(key)) throw new Error(`${difficulty} repeated ${key}`);
    seen.add(key);
    target.record(cell, ocean.receiveShot(cell));
    shots++;
  }
  return shots;
}

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];

describe.each(DIFFICULTIES)('%s Computer Opponent', (difficulty) => {
  it('never repeats a Cell and always finishes', () => {
    const rng = seededRng(10);
    for (let i = 0; i < 50; i++) {
      const shots = shotsToSink(difficulty, randomFleet(rng), rng);
      expect(shots).toBeLessThanOrEqual(100);
    }
  });
});

describe('targeting', () => {
  const fleet: Ship[] = [
    { shipClass: 'Carrier', bow: parseCell('C3'), orientation: 'horizontal' },
    { shipClass: 'Battleship', bow: parseCell('A10'), orientation: 'horizontal' },
    { shipClass: 'Cruiser', bow: parseCell('J1'), orientation: 'vertical' },
    { shipClass: 'Submarine', bow: parseCell('A6'), orientation: 'vertical' },
    { shipClass: 'Destroyer', bow: parseCell('G8'), orientation: 'horizontal' },
  ];

  it.each(['normal', 'hard'] as const)('%s finishes a Ship it has hit', (difficulty) => {
    for (let seed = 0; seed < 50; seed++) {
      const rng = seededRng(seed);
      const ocean = new OceanGrid(fleet);
      const target = new TargetGrid();
      target.record(parseCell('E3'), ocean.receiveShot(parseCell('E3')));
      // A Carrier needs four more Hits; allow a few Misses to find the axis and ends.
      let sunk = false;
      for (let i = 0; i < 10 && !sunk; i++) {
        const cell = chooseShot(difficulty, target, rng);
        const result = ocean.receiveShot(cell);
        target.record(cell, result);
        sunk = result.kind === 'sunk' && result.shipClass === 'Carrier';
      }
      expect(sunk).toBe(true);
    }
  });

  it('Easy ignores Hits', () => {
    const target = new TargetGrid();
    target.record(parseCell('E5'), { kind: 'hit' });
    const picks = new Set<string>();
    const rng = seededRng(1);
    for (let i = 0; i < 200; i++) picks.add(cellKey(chooseShot('easy', target, rng)));
    expect(picks.size).toBeGreaterThan(50);
  });
});

describe('strength', () => {
  it('Hard averages fewer Shots than Normal, and Normal fewer than Easy, over 500 Matches', () => {
    const fleetRng = seededRng(42);
    const fleets = Array.from({ length: 500 }, () => randomFleet(fleetRng));
    const avg = (d: Difficulty) => {
      const rng = seededRng(7);
      return fleets.reduce((sum, f) => sum + shotsToSink(d, f, rng), 0) / fleets.length;
    };
    const easy = avg('easy');
    const normal = avg('normal');
    const hard = avg('hard');
    console.log(`average Shots to Victory: easy ${easy.toFixed(1)}, normal ${normal.toFixed(1)}, hard ${hard.toFixed(1)}`);
    expect(normal).toBeLessThan(easy);
    expect(hard).toBeLessThan(normal);
  });
});
