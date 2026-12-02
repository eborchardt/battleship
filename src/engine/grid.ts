import { shipCells } from './fleet';
import { type Cell, type Result, type Ship, type ShipClass, cellKey, inGrid } from './types';
import { SHIP_CLASSES } from './fleet';

/** A Side's Ocean Grid: its Fleet and the Shots fired at it. */
export class OceanGrid {
  readonly ships: readonly Ship[];
  private readonly shipAt = new Map<string, Ship>();
  private readonly hits = new Map<Ship, number>();
  private readonly shots = new Map<string, Result>();

  constructor(ships: readonly Ship[]) {
    this.ships = ships;
    for (const ship of ships) {
      for (const c of shipCells(ship)) {
        const key = cellKey(c);
        if (!inGrid(c)) throw new Error('Ship outside the grid');
        if (this.shipAt.has(key)) throw new Error('Ships overlap');
        this.shipAt.set(key, ship);
      }
      this.hits.set(ship, 0);
    }
  }

  hasShot(cell: Cell): boolean {
    return this.shots.has(cellKey(cell));
  }

  resultAt(cell: Cell): Result | undefined {
    return this.shots.get(cellKey(cell));
  }

  shipAtCell(cell: Cell): Ship | undefined {
    return this.shipAt.get(cellKey(cell));
  }

  receiveShot(cell: Cell): Result {
    if (!inGrid(cell)) throw new Error('Shot outside the grid');
    const key = cellKey(cell);
    if (this.shots.has(key)) throw new Error('Cell already fired at');
    const ship = this.shipAt.get(key);
    let result: Result;
    if (!ship) {
      result = { kind: 'miss' };
    } else {
      const n = this.hits.get(ship)! + 1;
      this.hits.set(ship, n);
      const cells = shipCells(ship);
      result = n === cells.length ? { kind: 'sunk', shipClass: ship.shipClass, cells } : { kind: 'hit' };
    }
    this.shots.set(key, result);
    return result;
  }

  isSunk(ship: Ship): boolean {
    return this.hits.get(ship) === shipCells(ship).length;
  }

  allSunk(): boolean {
    return this.ships.every((s) => this.isSunk(s));
  }

  unsunkShips(): Ship[] {
    return this.ships.filter((s) => !this.isSunk(s));
  }
}

export type TargetMark = 'miss' | 'hit' | 'sunk';

/**
 * A Side's Target Grid: what it learned from its own Shots. This is all a
 * Computer Opponent strategy may read; it never holds unsunk Ship positions.
 */
export class TargetGrid {
  private readonly marks = new Map<string, TargetMark>();
  private readonly sunk: ShipClass[] = [];

  record(cell: Cell, result: Result): void {
    if (result.kind === 'sunk') {
      for (const c of result.cells) this.marks.set(cellKey(c), 'sunk');
      this.sunk.push(result.shipClass);
    } else {
      this.marks.set(cellKey(cell), result.kind);
    }
  }

  markAt(cell: Cell): TargetMark | undefined {
    return this.marks.get(cellKey(cell));
  }

  isTried(cell: Cell): boolean {
    return this.marks.has(cellKey(cell));
  }

  sunkClasses(): readonly ShipClass[] {
    return this.sunk;
  }

  remainingClasses(): ShipClass[] {
    return SHIP_CLASSES.filter((c) => !this.sunk.includes(c));
  }
}
