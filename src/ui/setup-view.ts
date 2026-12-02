import {
  type Cell,
  type Match,
  type Orientation,
  type Ship,
  type ShipClass,
  SHIP_CLASSES,
  SHIP_LENGTH,
  cellKey,
  cellName,
  inGrid,
  shipCells,
} from '../engine';
import { h } from './dom';
import { GridView } from './grid-view';
import { hullClasses, pips } from './paint';
import { sound } from './sound';

export interface SetupContext {
  announce(text: string): void;
  onStart(fleet: readonly Ship[]): void;
}

interface Drag {
  shipClass: ShipClass;
  /** Index of the grabbed Cell within the Ship, so a moved Ship keeps its offset under the pointer. */
  grab: number;
  orientation: Orientation;
  moved: boolean;
  startX: number;
  startY: number;
  /** The Cell where a drag from the grid began; a release there without moving is a click. */
  origin: Cell | null;
}

const flip = (o: Orientation): Orientation => (o === 'horizontal' ? 'vertical' : 'horizontal');

/**
 * Setup Phase: a dock of Ship Classes, drag and drop with the pointer, and
 * keyboard placement on the shared Cursor.
 */
export class SetupView {
  readonly el: HTMLElement;
  private readonly grid: GridView;
  private readonly dock: HTMLElement;
  private readonly startBtn: HTMLButtonElement;
  private readonly orientLabel: HTMLElement;
  private selected: ShipClass | null;
  private orientation: Orientation = 'horizontal';
  private drag: Drag | null = null;
  private lastWheel = 0;
  private readonly cleanup: (() => void)[] = [];

  constructor(
    private readonly match: Match,
    private readonly ctx: SetupContext,
  ) {
    this.selected = match.unplacedClasses()[0] ?? null;

    this.grid = new GridView({
      label: 'Your Ocean Grid, Setup',
      interactive: true,
      extraClass: 'setup-grid',
      clickActivates: false,
      paint: (c) => this.paint(c),
      onActivate: (c) => this.activate(c),
      onCursor: () => this.grid?.refresh(),
    });

    this.dock = h('div', { class: 'dock', role: 'group', 'aria-label': 'Ships to place' });
    this.orientLabel = h('span', { class: 'hint' });
    this.startBtn = h('button', { class: 'btn primary', type: 'button', text: 'Start battle' });
    const rotateBtn = h('button', { class: 'btn', type: 'button', text: 'Rotate (R)' });
    const randomBtn = h('button', { class: 'btn', type: 'button', text: 'Randomize (Shift+R)' });
    const clearBtn = h('button', { class: 'btn', type: 'button', text: 'Clear' });
    rotateBtn.addEventListener('click', () => this.rotate());
    randomBtn.addEventListener('click', () => this.randomize());
    clearBtn.addEventListener('click', () => this.clear());
    this.startBtn.addEventListener('click', () => this.start());

    const side = h('div', { class: 'panel' }, [
      h('h2', { class: 'board-title' }, [h('span', { text: 'Your Fleet' }), this.orientLabel]),
      this.dock,
      h('div', { class: 'setup-actions' }, [rotateBtn, randomBtn, clearBtn, this.startBtn]),
      h('p', {
        class: 'hint',
        text: 'Drag a Ship onto the grid, or pick one with 1–5 and place it with the arrow keys and Enter. Right-click, the wheel or R rotates. Drag a placed Ship to move it; Delete removes the selected Ship.',
      }),
    ]);

    this.el = h('section', { class: 'screen', 'aria-label': 'Setup' }, [
      h('div', { class: 'boards setup' }, [
        h('div', {}, [h('h2', { class: 'board-title' }, [h('span', { text: 'Ocean Grid' })]), this.grid.el]),
        side,
      ]),
    ]);

    this.bindPointer();
    this.render();
  }

  destroy(): void {
    for (const f of this.cleanup) f();
  }

  focus(): void {
    this.grid.focus();
  }

  /** Screen-level keys, active wherever focus is on the Setup screen. */
  onKey(e: KeyboardEvent): boolean {
    if (e.key >= '1' && e.key <= '5' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      this.select(SHIP_CLASSES[Number(e.key) - 1]!);
      return true;
    }
    if (e.key === 'R' || (e.key === 'r' && e.shiftKey)) {
      this.randomize();
      return true;
    }
    if (e.key === 'r') {
      this.rotate();
      return true;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (this.selected && this.isPlaced(this.selected)) {
        const cls = this.selected;
        this.match.removeShip(cls);
        this.ctx.announce(`${cls} removed`);
        this.render();
      }
      return true;
    }
    if (e.key === 'Escape' && (this.selected || this.drag)) {
      this.drag = null;
      this.selected = null;
      this.render();
      return true;
    }
    return false;
  }

  private isPlaced(cls: ShipClass): boolean {
    return this.match.fleet.some((s) => s.shipClass === cls);
  }

  private placedShip(cls: ShipClass): Ship | undefined {
    return this.match.fleet.find((s) => s.shipClass === cls);
  }

  /** The Ship that would be placed at the Cursor, if a preview is showing. */
  private preview(): Ship | null {
    const cursor = this.grid?.cursor;
    if (!cursor) return null;
    if (this.drag) {
      if (!this.drag.moved && this.drag.origin) return null;
      if (!this.grid.engaged) return null;
      return this.shipAt(this.drag.shipClass, cursor, this.drag.orientation, this.drag.grab);
    }
    if (!this.selected || !this.grid.engaged) return null;
    const placed = this.placedShip(this.selected);
    if (placed && shipCells(placed).some((c) => c.col === cursor.col && c.row === cursor.row)) return null;
    return this.shipAt(this.selected, cursor, this.orientation, 0);
  }

  private shipAt(cls: ShipClass, cursor: Cell, orientation: Orientation, grab: number): Ship {
    const bow =
      orientation === 'horizontal' ? { col: cursor.col - grab, row: cursor.row } : { col: cursor.col, row: cursor.row - grab };
    return { shipClass: cls, bow, orientation };
  }

  private paint(cell: Cell) {
    const hulls = hullClasses(this.match.fleet);
    const hull = hulls.get(cellKey(cell));
    const classes: string[] = [];
    let state = 'empty';
    if (hull) {
      classes.push(...hull.classes);
      if (hull.ship.shipClass === this.selected) classes.push('selected');
      if (this.drag?.moved && this.drag.shipClass === hull.ship.shipClass) classes.push('lifted');
      state = hull.ship.shipClass;
    }
    const p = this.preview();
    if (p && shipCells(p).some((c) => c.col === cell.col && c.row === cell.row)) {
      classes.push('preview');
      if (!this.match.canPlace(p)) classes.push('illegal');
    }
    return { classes, state };
  }

  private select(cls: ShipClass | null): void {
    this.selected = cls;
    if (cls) {
      const placed = this.placedShip(cls);
      if (placed) this.orientation = placed.orientation;
      this.ctx.announce(`${cls} selected, length ${SHIP_LENGTH[cls]}, ${this.orientation}`);
    }
    this.render();
  }

  private tryPlace(ship: Ship): boolean {
    if (!this.match.placeShip(ship)) {
      sound.play('error');
      this.ctx.announce(`${ship.shipClass} does not fit at ${cellName(ship.bow)}`);
      return false;
    }
    sound.play('place');
    const next = this.match.unplacedClasses()[0] ?? null;
    this.ctx.announce(
      `${ship.shipClass} placed at ${inGrid(ship.bow) ? cellName(ship.bow) : ''}, ${ship.orientation}.` +
        (next ? ` Next: ${next}.` : ' All Ships placed. Press Start battle.'),
    );
    this.selected = next;
    if (next) this.orientation = ship.orientation;
    return true;
  }

  /** Click on a Cell without dragging, or Enter/Space on the Cursor. */
  private activate(cell: Cell): void {
    const occupant = this.match.fleet.find((s) => shipCells(s).some((c) => c.col === cell.col && c.row === cell.row));
    if (this.selected) {
      const placed = this.placedShip(this.selected);
      const onSelf = placed && occupant === placed;
      if (onSelf) {
        this.selected = null;
        this.ctx.announce(`${placed.shipClass} released`);
      } else if (occupant && !this.match.canPlace(this.shipAt(this.selected, cell, this.orientation, 0))) {
        this.select(occupant.shipClass);
        return;
      } else {
        this.tryPlace(this.shipAt(this.selected, cell, this.orientation, 0));
      }
    } else if (occupant) {
      this.select(occupant.shipClass);
      return;
    }
    this.render();
  }

  private rotate(): void {
    if (this.drag) {
      this.drag.orientation = flip(this.drag.orientation);
      this.render();
      return;
    }
    const cursor = this.grid.cursor;
    const under = this.grid.engaged
      ? this.match.fleet.find((s) => shipCells(s).some((c) => c.col === cursor.col && c.row === cursor.row))
      : undefined;
    const target = this.selected ? this.placedShip(this.selected) : under;
    this.orientation = flip(this.orientation);
    // Rotate a placed Ship in place around its bow when the Cursor is on it or nothing else is pending.
    if (target && (target === under || !this.grid.engaged)) {
      const turned = { ...target, orientation: flip(target.orientation) };
      if (this.match.placeShip(turned)) {
        this.orientation = turned.orientation;
        this.selected = target.shipClass;
        sound.play('place');
        this.ctx.announce(`${target.shipClass} rotated, ${turned.orientation}`);
      } else {
        sound.play('error');
        this.ctx.announce(`${target.shipClass} cannot rotate there`);
      }
    } else {
      this.ctx.announce(this.orientation);
    }
    this.render();
  }

  private randomize(): void {
    this.match.randomizeFleet();
    this.selected = null;
    sound.play('place');
    this.ctx.announce('Fleet randomized. Press Start battle.');
    this.render();
  }

  private clear(): void {
    this.match.clearFleet();
    this.selected = SHIP_CLASSES[0]!;
    this.orientation = 'horizontal';
    this.ctx.announce('Fleet cleared');
    this.render();
  }

  private start(): void {
    if (!this.match.canStart()) return;
    this.ctx.onStart(this.match.fleet);
  }

  private render(): void {
    this.grid.refresh();
    this.orientLabel.textContent = this.drag ? this.drag.orientation : this.orientation;
    this.startBtn.disabled = !this.match.canStart();
    this.dock.replaceChildren(
      ...SHIP_CLASSES.map((cls, i) => {
        const placed = this.isPlaced(cls);
        const btn = h(
          'button',
          {
            type: 'button',
            class: `dock-item ${placed ? 'placed' : ''} ${cls === this.selected ? 'selected' : ''} ${this.drag?.shipClass === cls ? 'dragging' : ''}`,
            'data-class': cls,
            'aria-pressed': cls === this.selected ? 'true' : 'false',
            'aria-label': `${cls}, length ${SHIP_LENGTH[cls]}, ${placed ? 'placed' : 'not placed'}`,
          },
          [h('span', {}, [h('span', { class: 'key', text: String(i + 1) }), cls]), pips(SHIP_LENGTH[cls])],
        );
        return btn;
      }),
    );
  }

  private bindPointer(): void {
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const dockBtn = (e.target as HTMLElement).closest<HTMLElement>('.dock-item');
      if (dockBtn && this.dock.contains(dockBtn)) {
        const cls = dockBtn.dataset.class as ShipClass;
        const placed = this.placedShip(cls);
        this.drag = {
          shipClass: cls,
          grab: 0,
          orientation: placed?.orientation ?? this.orientation,
          moved: false,
          startX: e.clientX,
          startY: e.clientY,
          origin: null,
        };
        e.preventDefault();
        return;
      }
      const cell = this.grid.cellAt(e.clientX, e.clientY);
      if (!cell) return;
      e.preventDefault();
      this.grid.setCursor(cell, true);
      const ship = this.match.fleet.find((s) => shipCells(s).some((c) => c.col === cell.col && c.row === cell.row));
      if (ship) {
        const grab = shipCells(ship).findIndex((c) => c.col === cell.col && c.row === cell.row);
        this.drag = {
          shipClass: ship.shipClass,
          grab,
          orientation: ship.orientation,
          moved: false,
          startX: e.clientX,
          startY: e.clientY,
          origin: cell,
        };
      } else {
        this.activate(cell);
      }
    };

    const onMove = (e: PointerEvent) => {
      const d = this.drag;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 6) {
        d.moved = true;
        this.selected = d.shipClass;
        this.render();
      }
      if (!d.moved) return;
      const cell = this.grid.cellAt(e.clientX, e.clientY);
      if (cell) this.grid.setCursor(cell, false);
      else this.grid.refresh();
    };

    const onUp = (e: PointerEvent) => {
      const d = this.drag;
      if (!d) return;
      this.drag = null;
      if (!d.moved) {
        if (d.origin) this.activate(d.origin);
        else this.select(this.selected === d.shipClass ? null : d.shipClass);
        return;
      }
      const cell = this.grid.cellAt(e.clientX, e.clientY);
      if (cell) {
        const ship = this.shipAt(d.shipClass, cell, d.orientation, d.grab);
        if (this.tryPlace(ship)) this.orientation = d.orientation;
        else this.selected = d.shipClass;
      } else {
        this.selected = d.shipClass;
      }
      this.render();
    };

    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      this.rotate();
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      if (now - this.lastWheel < 250) return;
      this.lastWheel = now;
      this.rotate();
    };
    const onDockKey = (e: KeyboardEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.dock-item');
      if (btn && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        const cls = btn.dataset.class as ShipClass;
        this.select(cls);
        this.grid.focus();
      }
    };

    this.el.addEventListener('pointerdown', onDown);
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    this.grid.gridEl.addEventListener('contextmenu', onContext);
    this.grid.gridEl.addEventListener('wheel', onWheel, { passive: false });
    this.dock.addEventListener('keydown', onDockKey);
    this.cleanup.push(
      () => document.removeEventListener('pointermove', onMove),
      () => document.removeEventListener('pointerup', onUp),
    );
  }
}
