import { type Cell, type Ship, cellKey, shipCells } from '../engine';

/** Classes that draw each Cell of the Ships as one hull: orientation, bow and stern. */
export function hullClasses(ships: readonly Ship[]): Map<string, { ship: Ship; classes: string[] }> {
  const map = new Map<string, { ship: Ship; classes: string[] }>();
  for (const ship of ships) {
    const cells = shipCells(ship);
    cells.forEach((c: Cell, i) => {
      const classes = ['ship', ship.orientation === 'horizontal' ? 'h' : 'v'];
      if (i === 0) classes.push('bow');
      if (i === cells.length - 1) classes.push('stern');
      map.set(cellKey(c), { ship, classes });
    });
  }
  return map;
}

export function pips(length: number): HTMLElement {
  const el = document.createElement('span');
  el.className = 'pips';
  el.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < length; i++) el.append(document.createElement('i'));
  return el;
}
