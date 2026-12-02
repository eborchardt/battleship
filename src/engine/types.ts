/** A Cell: column 0–9 maps to A–J, row 0–9 maps to 1–10. */
export interface Cell {
  readonly col: number;
  readonly row: number;
}

export type ShipClass = 'Carrier' | 'Battleship' | 'Cruiser' | 'Submarine' | 'Destroyer';

export type Orientation = 'horizontal' | 'vertical';

export interface Ship {
  readonly shipClass: ShipClass;
  readonly bow: Cell;
  readonly orientation: Orientation;
}

/** A Sunk Result names the Ship Class and reveals the Ship's Cells. */
export type Result =
  | { readonly kind: 'miss' }
  | { readonly kind: 'hit' }
  | { readonly kind: 'sunk'; readonly shipClass: ShipClass; readonly cells: readonly Cell[] };

export type Phase = 'setup' | 'battle' | 'victory';

export type SideId = 'player' | 'opponent';

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Returns a float in [0, 1). Injectable so tests are deterministic. */
export type Rng = () => number;

export const GRID_SIZE = 10;

export function cellKey(cell: Cell): string {
  return `${cell.col},${cell.row}`;
}

export function cellName(cell: Cell): string {
  return `${String.fromCharCode(65 + cell.col)}${cell.row + 1}`;
}

export function parseCell(name: string): Cell {
  const m = /^([A-Ja-j])(10|[1-9])$/.exec(name.trim());
  if (!m) throw new Error(`Not a Cell: ${name}`);
  return { col: m[1]!.toUpperCase().charCodeAt(0) - 65, row: Number(m[2]) - 1 };
}

export function inGrid(cell: Cell): boolean {
  return cell.col >= 0 && cell.col < GRID_SIZE && cell.row >= 0 && cell.row < GRID_SIZE;
}

export function allCells(): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) cells.push({ col, row });
  }
  return cells;
}

export function pick<T>(items: readonly T[], rng: Rng): T {
  if (items.length === 0) throw new Error('Cannot pick from an empty list');
  return items[Math.floor(rng() * items.length)]!;
}

/** Seeded PRNG (mulberry32) for reproducible Matches and tests. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
