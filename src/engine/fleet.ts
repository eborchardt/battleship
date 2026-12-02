import { type Cell, type Orientation, type Rng, type Ship, type ShipClass, GRID_SIZE, cellKey, inGrid } from './types';

export const SHIP_CLASSES: readonly ShipClass[] = ['Carrier', 'Battleship', 'Cruiser', 'Submarine', 'Destroyer'];

export const SHIP_LENGTH: Readonly<Record<ShipClass, number>> = {
  Carrier: 5,
  Battleship: 4,
  Cruiser: 3,
  Submarine: 3,
  Destroyer: 2,
};

export function shipCells(ship: Ship): Cell[] {
  const cells: Cell[] = [];
  for (let i = 0; i < SHIP_LENGTH[ship.shipClass]; i++) {
    cells.push(
      ship.orientation === 'horizontal'
        ? { col: ship.bow.col + i, row: ship.bow.row }
        : { col: ship.bow.col, row: ship.bow.row + i },
    );
  }
  return cells;
}

/**
 * A Placement is legal when every Cell is inside the grid and no Cell is shared
 * with another Ship. A Ship of the same Class in `fleet` is ignored, so moving a
 * Ship checks against the others only. Ships may touch.
 */
export function isLegalPlacement(fleet: readonly Ship[], ship: Ship): boolean {
  const cells = shipCells(ship);
  if (!cells.every(inGrid)) return false;
  const occupied = new Set<string>();
  for (const other of fleet) {
    if (other.shipClass === ship.shipClass) continue;
    for (const c of shipCells(other)) occupied.add(cellKey(c));
  }
  return cells.every((c) => !occupied.has(cellKey(c)));
}

export function isCompleteFleet(fleet: readonly Ship[]): boolean {
  if (fleet.length !== SHIP_CLASSES.length) return false;
  const classes = new Set(fleet.map((s) => s.shipClass));
  return SHIP_CLASSES.every((c) => classes.has(c)) && fleet.every((s) => isLegalPlacement(fleet, s));
}

function randomShip(shipClass: ShipClass, rng: Rng): Ship {
  const orientation: Orientation = rng() < 0.5 ? 'horizontal' : 'vertical';
  const len = SHIP_LENGTH[shipClass];
  const maxCol = orientation === 'horizontal' ? GRID_SIZE - len : GRID_SIZE - 1;
  const maxRow = orientation === 'vertical' ? GRID_SIZE - len : GRID_SIZE - 1;
  return {
    shipClass,
    orientation,
    bow: { col: Math.floor(rng() * (maxCol + 1)), row: Math.floor(rng() * (maxRow + 1)) },
  };
}

/** Any legal random Fleet. */
export function randomFleet(rng: Rng): Ship[] {
  const fleet: Ship[] = [];
  for (const shipClass of SHIP_CLASSES) {
    let ship: Ship;
    do ship = randomShip(shipClass, rng);
    while (!isLegalPlacement(fleet, ship));
    fleet.push(ship);
  }
  return fleet;
}

export function onEdge(ship: Ship): boolean {
  return shipCells(ship).every(
    (c) => c.col === 0 || c.row === 0 || c.col === GRID_SIZE - 1 || c.row === GRID_SIZE - 1,
  );
}

/** Number of Ship pairs that touch orthogonally. */
export function touchingPairs(fleet: readonly Ship[]): number {
  let pairs = 0;
  for (let i = 0; i < fleet.length; i++) {
    const a = shipCells(fleet[i]!);
    for (let j = i + 1; j < fleet.length; j++) {
      const b = shipCells(fleet[j]!);
      if (a.some((p) => b.some((q) => Math.abs(p.col - q.col) + Math.abs(p.row - q.row) === 1))) pairs++;
    }
  }
  return pairs;
}

/**
 * A random Fleet for the Computer Opponent. It rejects layouts where every Ship
 * sits on the edge, and packed layouts where more than one pair of Ships touch.
 */
export function randomOpponentFleet(rng: Rng): Ship[] {
  for (;;) {
    const fleet = randomFleet(rng);
    if (fleet.every(onEdge)) continue;
    if (touchingPairs(fleet) > 1) continue;
    return fleet;
  }
}
