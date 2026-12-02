import {
  type Cell,
  type Match,
  type ShotEvent,
  type SideId,
  SHIP_CLASSES,
  SHIP_LENGTH,
  cellKey,
  cellName,
} from '../engine';
import { h } from './dom';
import { GridView } from './grid-view';
import { hullClasses, pips } from './paint';
import { sound } from './sound';

export interface BattleContext {
  announce(text: string): void;
  onVictory(): void;
}

const THINK_MIN_MS = 500;
const THINK_SPREAD_MS = 400;
const VICTORY_DELAY_MS = 900;

/**
 * Battle Phase: the Player fires on the Target Grid; after each Shot the
 * Computer Opponent "thinks" for 500–900 ms and fires at the Ocean Grid.
 */
export class BattleView {
  readonly el: HTMLElement;
  private readonly targetGrid: GridView;
  private readonly oceanGrid: GridView;
  private readonly statusEl: HTMLElement;
  private readonly lastEl: HTMLElement;
  private readonly turnEl: HTMLElement;
  private readonly enemyFleet: HTMLElement;
  private readonly ownFleet: HTMLElement;
  private readonly playerCounter: HTMLElement;
  private readonly opponentCounter: HTMLElement;
  private timer: number | undefined;
  private paused = false;
  private thinking = false;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(
    private readonly match: Match,
    private readonly ctx: BattleContext,
  ) {
    this.targetGrid = new GridView({
      label: 'Target Grid: your Shots at the Computer Opponent',
      interactive: true,
      extraClass: 'sonar',
      paint: (c) => this.paintTarget(c),
      onActivate: (c) => this.fire(c),
      onCursor: () => undefined,
    });
    this.oceanGrid = new GridView({
      label: 'Your Ocean Grid: the Computer Opponent’s Shots at your Fleet',
      interactive: false,
      paint: (c) => this.paintOcean(c),
    });

    this.lastEl = h('span', { class: 'last', text: 'Battle stations.' });
    this.turnEl = h('span', { class: 'turn', text: 'Your Turn' });
    this.statusEl = h('div', { class: 'status panel' }, [this.lastEl, this.turnEl]);
    this.enemyFleet = h('div', { class: 'fleet-panel' });
    this.ownFleet = h('div', { class: 'fleet-panel' });
    this.playerCounter = h('div', { class: 'counter' });
    this.opponentCounter = h('div', { class: 'counter' });

    this.el = h('section', { class: 'screen', 'aria-label': 'Battle' }, [
      this.statusEl,
      h('div', { class: 'boards' }, [
        h('div', { class: 'target-col panel' }, [
          h('h2', { class: 'board-title' }, [h('span', { text: 'Target Grid' }), h('span', { text: 'Computer Opponent' })]),
          this.targetGrid.el,
          this.playerCounter,
          this.enemyFleet,
        ]),
        h('div', { class: 'panel' }, [
          h('h2', { class: 'board-title' }, [h('span', { text: 'Ocean Grid' }), h('span', { text: 'Your Fleet' })]),
          this.oceanGrid.el,
          this.opponentCounter,
          this.ownFleet,
        ]),
      ]),
    ]);

    this.unsubscribe.push(
      match.on('result', (e) => this.onResult(e)),
      match.on('phase', (p) => {
        if (p === 'victory') {
          this.render();
          window.setTimeout(() => this.ctx.onVictory(), VICTORY_DELAY_MS);
        }
      }),
    );
    this.render();
  }

  destroy(): void {
    window.clearTimeout(this.timer);
    for (const u of this.unsubscribe) u();
  }

  focus(): void {
    this.targetGrid.focus();
  }

  onKey(): boolean {
    return false;
  }

  /** Stops the Computer Opponent's clock while the menu is open. */
  pause(): void {
    this.paused = true;
    window.clearTimeout(this.timer);
  }

  resume(): void {
    this.paused = false;
    if (this.thinking) this.scheduleOpponent();
  }

  /** After Victory: the Target Grid reveals the Computer Opponent's unsunk Ships. */
  reveal(): void {
    this.render();
  }

  private fire(cell: Cell): void {
    if (this.thinking || this.paused || this.match.phase !== 'battle') return;
    if (!this.match.canFire(cell)) {
      sound.play('error');
      this.ctx.announce(`${cellName(cell)} already fired at`);
      return;
    }
    sound.play('fire');
    this.match.fire(cell);
    if (this.match.phase === 'battle') {
      this.thinking = true;
      this.render();
      this.scheduleOpponent();
    }
  }

  private scheduleOpponent(): void {
    window.clearTimeout(this.timer);
    const delay = THINK_MIN_MS + Math.random() * THINK_SPREAD_MS;
    this.timer = window.setTimeout(() => {
      if (this.paused || this.match.phase !== 'battle') return;
      this.thinking = false;
      this.match.opponentTurn();
      this.render();
    }, delay);
  }

  private onResult(e: ShotEvent): void {
    const name = cellName(e.cell);
    const mine = e.side === 'player';
    const grid = mine ? this.targetGrid : this.oceanGrid;
    let text: string;
    switch (e.result.kind) {
      case 'miss':
        text = mine ? `Miss at ${name}` : `They missed at ${name}`;
        sound.play('splash');
        grid.refresh();
        grid.flash(e.cell, 'fx-miss');
        break;
      case 'hit':
        text = mine ? `Hit on ${name}!` : `They hit your Ship on ${name}`;
        sound.play('hit');
        grid.refresh();
        grid.flash(e.cell, 'fx-hit');
        break;
      case 'sunk':
        text = mine ? `You sunk their ${e.result.shipClass}!` : `They sunk your ${e.result.shipClass}`;
        sound.play('sink');
        grid.refresh();
        grid.flash(e.cell, 'fx-hit');
        for (const c of e.result.cells) grid.flash(c, 'fx-sunk');
        break;
    }
    this.lastEl.textContent = text;
    const next =
      this.match.phase === 'victory' ? '' : mine ? ' The Computer Opponent is aiming.' : ' Your Turn.';
    this.ctx.announce(text + next);
  }

  private paintTarget(cell: Cell) {
    const mark = this.match.target('player').markAt(cell);
    const classes: string[] = [];
    let state = 'not fired';
    if (mark === 'sunk') {
      const ship = this.match.ocean('opponent').shipAtCell(cell)!;
      classes.push(...(hullClasses([ship]).get(cellKey(cell))?.classes ?? []), 'sunk-ship', 'sunk-cell');
      state = `Sunk ${ship.shipClass}`;
    } else if (this.match.phase === 'victory') {
      const ship = this.match.ocean('opponent').shipAtCell(cell);
      if (ship && !this.match.ocean('opponent').isSunk(ship)) {
        classes.push(...(hullClasses([ship]).get(cellKey(cell))?.classes ?? []), 'revealed');
        state = `${ship.shipClass}, revealed`;
      }
    }
    if (mark === 'hit') state = 'Hit';
    if (mark === 'miss') state = 'Miss';
    if (!mark && this.match.phase === 'battle') classes.push('aim');
    return { classes, mark, state };
  }

  private paintOcean(cell: Cell) {
    const ocean = this.match.ocean('player');
    const ship = ocean.shipAtCell(cell);
    const shot = ocean.resultAt(cell);
    const classes: string[] = [];
    let state = 'water';
    if (ship) {
      classes.push(...(hullClasses([ship]).get(cellKey(cell))?.classes ?? []));
      const sunk = ocean.isSunk(ship);
      if (sunk) classes.push('sunk-ship');
      state = `your ${ship.shipClass}${sunk ? ', Sunk' : shot ? ', Hit' : ''}`;
    } else if (shot) {
      state = 'Miss';
    }
    const mark = shot ? (shot.kind === 'miss' ? 'miss' : ship && ocean.isSunk(ship) ? 'sunk' : 'hit') : undefined;
    return { classes, mark, state } as const;
  }

  private fleetPanel(el: HTMLElement, title: string, sunk: readonly string[]): void {
    el.replaceChildren(
      h('h3', { text: title }),
      ...SHIP_CLASSES.map((cls) => {
        const isSunk = sunk.includes(cls);
        return h('div', { class: `fleet-row ${isSunk ? 'sunk' : ''}` }, [
          h('span', { class: 'name', text: `${cls}${isSunk ? ' (Sunk)' : ''}` }),
          pips(SHIP_LENGTH[cls]),
        ]);
      }),
    );
  }

  private counter(side: SideId): string {
    const s = this.match.statsFor(side);
    return `Shots ${s.shots} · Hits ${s.hits} · Accuracy ${Math.round(this.match.accuracy(side) * 100)}%`;
  }

  private render(): void {
    this.targetGrid.refresh();
    this.oceanGrid.refresh();
    this.targetGrid.setLocked(this.thinking || this.match.phase !== 'battle');
    this.statusEl.classList.toggle('thinking', this.thinking);
    this.turnEl.textContent =
      this.match.phase === 'victory'
        ? this.match.winner === 'player'
          ? 'Victory'
          : 'Defeat'
        : this.thinking
          ? 'Computer Opponent is aiming'
          : 'Your Turn';
    this.fleetPanel(this.enemyFleet, 'Their Fleet', this.match.target('player').sunkClasses());
    this.fleetPanel(this.ownFleet, 'Your Fleet', this.match.target('opponent').sunkClasses());
    this.playerCounter.textContent = `You: ${this.counter('player')}`;
    this.opponentCounter.textContent = `Computer Opponent: ${this.counter('opponent')}`;
  }
}
