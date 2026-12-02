import {
  Match,
  OceanGrid,
  type Ship,
  SHIP_CLASSES,
  cellName,
  isCompleteFleet,
  isLegalPlacement,
  onEdge,
  parseCell,
  randomFleet,
  randomOpponentFleet,
  seededRng,
  shipCells,
  touchingPairs,
} from '../src/engine';

const c = parseCell;

/** A fixed legal Fleet: each Ship horizontal on its own row, bows in column A. */
const FLEET: Ship[] = SHIP_CLASSES.map((shipClass, i) => ({
  shipClass,
  bow: { col: 0, row: i * 2 },
  orientation: 'horizontal',
}));

describe('Cells', () => {
  it('names and parses Cells', () => {
    expect(cellName({ col: 1, row: 6 })).toBe('B7');
    expect(c('J10')).toEqual({ col: 9, row: 9 });
    expect(() => c('K1')).toThrow();
    expect(() => c('A11')).toThrow();
  });
});

describe('Placement', () => {
  it('rejects a Ship outside the grid', () => {
    expect(isLegalPlacement([], { shipClass: 'Carrier', bow: c('G1'), orientation: 'horizontal' })).toBe(false);
    expect(isLegalPlacement([], { shipClass: 'Carrier', bow: c('F1'), orientation: 'horizontal' })).toBe(true);
    expect(isLegalPlacement([], { shipClass: 'Carrier', bow: c('A7'), orientation: 'vertical' })).toBe(false);
  });

  it('rejects overlap but allows touching', () => {
    const fleet: Ship[] = [{ shipClass: 'Carrier', bow: c('A1'), orientation: 'horizontal' }];
    expect(isLegalPlacement(fleet, { shipClass: 'Destroyer', bow: c('C1'), orientation: 'vertical' })).toBe(false);
    expect(isLegalPlacement(fleet, { shipClass: 'Destroyer', bow: c('A2'), orientation: 'horizontal' })).toBe(true);
  });

  it('ignores the Ship of the same Class so it can move', () => {
    const fleet: Ship[] = [{ shipClass: 'Carrier', bow: c('A1'), orientation: 'horizontal' }];
    expect(isLegalPlacement(fleet, { shipClass: 'Carrier', bow: c('B1'), orientation: 'horizontal' })).toBe(true);
  });

  it('produces legal random Fleets', () => {
    const rng = seededRng(1);
    for (let i = 0; i < 200; i++) expect(isCompleteFleet(randomFleet(rng))).toBe(true);
  });

  it('avoids all-edge and packed Computer Opponent Fleets', () => {
    const rng = seededRng(2);
    for (let i = 0; i < 200; i++) {
      const fleet = randomOpponentFleet(rng);
      expect(isCompleteFleet(fleet)).toBe(true);
      expect(fleet.every(onEdge)).toBe(false);
      expect(touchingPairs(fleet)).toBeLessThanOrEqual(1);
    }
  });
});

describe('Ocean Grid', () => {
  it('reports Miss, Hit and Sunk with the Ship Class', () => {
    const grid = new OceanGrid(FLEET);
    expect(grid.receiveShot(c('J10'))).toEqual({ kind: 'miss' });
    expect(grid.receiveShot(c('A9'))).toEqual({ kind: 'hit' });
    const sunk = grid.receiveShot(c('B9'));
    expect(sunk).toMatchObject({ kind: 'sunk', shipClass: 'Destroyer' });
    expect(sunk.kind === 'sunk' && sunk.cells.map(cellName)).toEqual(['A9', 'B9']);
    expect(grid.allSunk()).toBe(false);
  });

  it('refuses a second Shot at the same Cell', () => {
    const grid = new OceanGrid(FLEET);
    grid.receiveShot(c('E5'));
    expect(() => grid.receiveShot(c('E5'))).toThrow();
  });

  it('reaches all Sunk after every Ship Cell is hit', () => {
    const grid = new OceanGrid(FLEET);
    for (const ship of FLEET) for (const cell of shipCells(ship)) grid.receiveShot(cell);
    expect(grid.allSunk()).toBe(true);
  });
});

describe('Match', () => {
  it('starts only with a complete Fleet', () => {
    const m = new Match('easy', seededRng(3));
    expect(m.canStart()).toBe(false);
    expect(() => m.start()).toThrow();
    for (const ship of FLEET.slice(0, 4)) expect(m.placeShip(ship)).toBe(true);
    expect(m.unplacedClasses()).toEqual(['Destroyer']);
    expect(m.placeShip({ shipClass: 'Destroyer', bow: c('A1'), orientation: 'vertical' })).toBe(false);
    expect(m.placeShip(FLEET[4]!)).toBe(true);
    m.start();
    expect(m.phase).toBe('battle');
  });

  it('moves, removes and randomizes Ships during Setup', () => {
    const m = new Match('easy', seededRng(4));
    m.placeShip(FLEET[0]!);
    m.placeShip({ ...FLEET[0]!, bow: c('A10') });
    expect(m.fleet).toHaveLength(1);
    m.removeShip('Carrier');
    expect(m.fleet).toHaveLength(0);
    m.randomizeFleet();
    expect(m.canStart()).toBe(true);
    m.clearFleet();
    expect(m.canStart()).toBe(false);
  });

  it('alternates Turns on every Result and blocks out-of-turn Shots', () => {
    const m = new Match('normal', seededRng(5));
    m.setFleet(FLEET);
    m.start();
    const events: string[] = [];
    m.on('result', (e) => events.push(e.side));
    m.fire(c('E5'));
    expect(m.currentSide).toBe('opponent');
    expect(() => m.fire(c('E6'))).toThrow();
    m.opponentTurn();
    expect(m.currentSide).toBe('player');
    expect(() => m.opponentTurn()).toThrow();
    expect(events).toEqual(['player', 'opponent']);
    expect(m.turns).toBe(2);
  });

  it('refuses a repeated Shot by the Player', () => {
    const m = new Match('easy', seededRng(6));
    m.setFleet(FLEET);
    m.start();
    m.fire(c('A1'));
    m.opponentTurn();
    expect(m.canFire(c('A1'))).toBe(false);
    expect(() => m.fire(c('A1'))).toThrow();
  });

  it('declares Victory when one Fleet is sunk', () => {
    const m = new Match('easy', seededRng(7));
    m.setFleet(FLEET);
    m.start();
    const phases: string[] = [];
    m.on('phase', (p) => phases.push(p));
    const targets = m.ocean('opponent').ships.flatMap(shipCells);
    for (const cell of targets) {
      if (m.phase !== 'battle') break;
      m.fire(cell);
      if (m.phase === 'battle') m.opponentTurn();
    }
    expect(m.phase).toBe('victory');
    expect(phases).toEqual(['victory']);
    expect(m.winner).toBe('player');
    expect(m.accuracy('player')).toBe(1);
    expect(() => m.fire(c('J10'))).toThrow();
  });
});
