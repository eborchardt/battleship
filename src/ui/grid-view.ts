import { type Cell, GRID_SIZE, cellName } from '../engine';
import { h } from './dom';

export interface CellPaint {
  /** Classes on the Cell element. */
  classes: string[];
  /** Mark drawn on top: a Miss ring or a Hit cross. */
  mark?: 'miss' | 'hit' | 'sunk';
  /** Spoken state, appended to the Cell name: "B7, Hit". */
  state: string;
}

export interface GridViewOptions {
  label: string;
  /** Interactive grids show the aim marker and take Shots or Placements. */
  interactive: boolean;
  extraClass?: string;
  paint(cell: Cell): CellPaint;
  /** Click or Enter/Space on a Cell. */
  onActivate?(cell: Cell): void;
  /** The Cursor moved, or the grid was engaged or left (by pointer or focus). */
  onCursor?(cell: Cell, engaged: boolean): void;
  /** Extra keys; return true when handled. */
  onKey?(event: KeyboardEvent, cursor: Cell): boolean;
  /** When false, clicks do not activate; the owner handles pointer input itself. */
  clickActivates?: boolean;
}

/**
 * A 10×10 ARIA grid. It owns the Cursor, which the pointer and the keyboard
 * share: hovering moves it, arrows move it, and either can fire or place.
 */
export class GridView {
  readonly el: HTMLElement;
  readonly gridEl: HTMLElement;
  private readonly cells: HTMLElement[] = [];
  private readonly marks: HTMLElement[] = [];
  private cursorCell: Cell = { col: 0, row: 0 };
  private hovering = false;
  private focused = false;

  constructor(private readonly opts: GridViewOptions) {
    const cols = h('div', { class: 'col-labels', 'aria-hidden': 'true' });
    for (let c = 0; c < GRID_SIZE; c++) cols.append(h('span', { text: String.fromCharCode(65 + c) }));
    const rows = h('div', { class: 'row-labels', 'aria-hidden': 'true' });
    for (let r = 0; r < GRID_SIZE; r++) rows.append(h('span', { text: String(r + 1) }));

    this.gridEl = h('div', {
      class: 'grid',
      role: 'grid',
      'aria-label': opts.label,
      'aria-readonly': opts.interactive ? undefined : 'true',
    });
    for (let r = 0; r < GRID_SIZE; r++) {
      const row = h('div', { role: 'row' });
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = h('div', { class: 'cell', role: 'gridcell', tabindex: -1, 'data-col': c, 'data-row': r });
        const mark = h('span', { class: 'mark', 'aria-hidden': 'true' });
        cell.append(mark);
        row.append(cell);
        this.cells.push(cell);
        this.marks.push(mark);
      }
      this.gridEl.append(row);
    }

    const wrap = h('div', { class: 'grid-wrap' }, [this.gridEl]);
    this.el = h('div', { class: `board ${opts.interactive ? 'interactive' : ''} ${opts.extraClass ?? ''}` }, [cols, rows, wrap]);
    this.bind();
    this.refresh();
  }

  get cursor(): Cell {
    return this.cursorCell;
  }

  /** True while the pointer is over the grid or a Cell has focus. */
  get engaged(): boolean {
    return this.hovering || this.focused;
  }

  cellEl(cell: Cell): HTMLElement {
    return this.cells[cell.row * GRID_SIZE + cell.col]!;
  }

  /** The Cell under a viewport point, for drag and drop. */
  cellAt(x: number, y: number): Cell | null {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.cell');
    if (!el || !this.gridEl.contains(el)) return null;
    return { col: Number(el.dataset.col), row: Number(el.dataset.row) };
  }

  setCursor(cell: Cell, focus: boolean): void {
    this.cursorCell = cell;
    if (focus) this.cellEl(cell).focus();
    this.refresh();
    this.opts.onCursor?.(cell, this.engaged);
  }

  focus(): void {
    this.cellEl(this.cursorCell).focus();
  }

  setLocked(locked: boolean): void {
    this.el.classList.toggle('locked', locked);
  }

  /** Repaints every Cell from the owner's state. */
  refresh(): void {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = { col: c, row: r };
        const i = r * GRID_SIZE + c;
        const el = this.cells[i]!;
        const p = this.opts.paint(cell);
        const isCursor = c === this.cursorCell.col && r === this.cursorCell.row;
        const fx = [...el.classList].filter((k) => k.startsWith('fx-'));
        el.className = ['cell', ...p.classes, ...fx, isCursor && this.engaged ? 'cursor' : ''].filter(Boolean).join(' ');
        el.tabIndex = isCursor ? 0 : -1;
        el.setAttribute('aria-label', `${cellName(cell)}, ${p.state}`);
        this.marks[i]!.className = `mark ${p.mark ?? ''}`;
      }
    }
  }

  /** Plays a one-shot animation class on a Cell. */
  flash(cell: Cell, fx: 'fx-miss' | 'fx-hit' | 'fx-sunk'): void {
    const el = this.cellEl(cell);
    el.classList.remove(fx);
    void el.offsetWidth;
    el.classList.add(fx);
    window.setTimeout(() => el.classList.remove(fx), 900);
  }

  private cellOf(target: EventTarget | null): Cell | null {
    const el = (target as HTMLElement | null)?.closest?.<HTMLElement>('.cell');
    if (!el) return null;
    return { col: Number(el.dataset.col), row: Number(el.dataset.row) };
  }

  private bind(): void {
    const g = this.gridEl;
    g.addEventListener('pointermove', (e) => {
      const cell = this.cellOf(e.target);
      if (!cell) return;
      this.hovering = true;
      if (cell.col !== this.cursorCell.col || cell.row !== this.cursorCell.row || !this.el.querySelector('.cursor')) {
        this.setCursor(cell, false);
      }
    });
    g.addEventListener('pointerleave', () => {
      this.hovering = false;
      this.refresh();
      this.opts.onCursor?.(this.cursorCell, this.engaged);
    });
    g.addEventListener('click', (e) => {
      if (this.opts.clickActivates === false) return;
      const cell = this.cellOf(e.target);
      if (cell) {
        this.cursorCell = cell;
        this.opts.onActivate?.(cell);
      }
    });
    g.addEventListener('focusin', (e) => {
      this.focused = true;
      const cell = this.cellOf(e.target);
      if (cell) this.cursorCell = cell;
      this.refresh();
      this.opts.onCursor?.(this.cursorCell, true);
    });
    g.addEventListener('focusout', (e) => {
      if (g.contains(e.relatedTarget as Node | null)) return;
      this.focused = false;
      this.refresh();
      this.opts.onCursor?.(this.cursorCell, this.engaged);
    });
    g.addEventListener('keydown', (e) => {
      const { col, row } = this.cursorCell;
      const move: Record<string, [number, number]> = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
      };
      const d = move[e.key];
      if (d) {
        e.preventDefault();
        const next = {
          col: Math.min(GRID_SIZE - 1, Math.max(0, col + d[0])),
          row: Math.min(GRID_SIZE - 1, Math.max(0, row + d[1])),
        };
        this.setCursor(next, true);
        return;
      }
      if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        this.setCursor({ col: e.key === 'Home' ? 0 : GRID_SIZE - 1, row }, true);
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
        e.preventDefault();
        this.opts.onActivate?.(this.cursorCell);
        return;
      }
      if (this.opts.onKey?.(e, this.cursorCell)) e.preventDefault();
    });
  }
}
