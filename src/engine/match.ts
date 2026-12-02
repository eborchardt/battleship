import { SHIP_CLASSES, isCompleteFleet, isLegalPlacement, randomFleet, randomOpponentFleet } from './fleet';
import { OceanGrid, TargetGrid } from './grid';
import { chooseShot } from './opponent';
import type { Cell, Difficulty, Phase, Result, Rng, Ship, ShipClass, SideId } from './types';

export interface ShotEvent {
  readonly side: SideId;
  readonly cell: Cell;
  readonly result: Result;
  readonly turn: number;
}

export interface MatchEvents {
  result: ShotEvent;
  phase: Phase;
}

type Listener<K extends keyof MatchEvents> = (event: MatchEvents[K]) => void;

export interface SideStats {
  readonly shots: number;
  readonly hits: number;
}

/**
 * One Match from the Setup Phase to Victory. The Player moves first; Turns
 * alternate whatever the Result. The UI reads state and calls these methods.
 */
export class Match {
  readonly difficulty: Difficulty;
  private readonly rng: Rng;
  private phaseValue: Phase = 'setup';
  private playerFleet: Ship[] = [];
  private oceans: Record<SideId, OceanGrid> | undefined;
  private readonly targets: Record<SideId, TargetGrid> = { player: new TargetGrid(), opponent: new TargetGrid() };
  private readonly stats: Record<SideId, { shots: number; hits: number }> = {
    player: { shots: 0, hits: 0 },
    opponent: { shots: 0, hits: 0 },
  };
  private turnSide: SideId = 'player';
  private turnCount = 0;
  private winnerValue: SideId | undefined;
  private readonly listeners: { [K in keyof MatchEvents]: Set<Listener<K>> } = {
    result: new Set(),
    phase: new Set(),
  };

  constructor(difficulty: Difficulty, rng: Rng = Math.random) {
    this.difficulty = difficulty;
    this.rng = rng;
  }

  on<K extends keyof MatchEvents>(event: K, listener: Listener<K>): () => void {
    this.listeners[event].add(listener);
    return () => this.listeners[event].delete(listener);
  }

  private emit<K extends keyof MatchEvents>(event: K, payload: MatchEvents[K]): void {
    for (const l of this.listeners[event]) l(payload);
  }

  get phase(): Phase {
    return this.phaseValue;
  }

  get currentSide(): SideId {
    return this.turnSide;
  }

  /** Number of Turns taken so far. */
  get turns(): number {
    return this.turnCount;
  }

  get winner(): SideId | undefined {
    return this.winnerValue;
  }

  // Setup Phase

  get fleet(): readonly Ship[] {
    return this.playerFleet;
  }

  canPlace(ship: Ship): boolean {
    return this.phaseValue === 'setup' && isLegalPlacement(this.playerFleet, ship);
  }

  /** Places or moves the Ship of that Class. Returns false if illegal. */
  placeShip(ship: Ship): boolean {
    if (!this.canPlace(ship)) return false;
    this.playerFleet = [...this.playerFleet.filter((s) => s.shipClass !== ship.shipClass), ship];
    return true;
  }

  removeShip(shipClass: ShipClass): void {
    this.requirePhase('setup');
    this.playerFleet = this.playerFleet.filter((s) => s.shipClass !== shipClass);
  }

  clearFleet(): void {
    this.requirePhase('setup');
    this.playerFleet = [];
  }

  setFleet(fleet: readonly Ship[]): boolean {
    this.requirePhase('setup');
    if (!isCompleteFleet(fleet)) return false;
    this.playerFleet = [...fleet];
    return true;
  }

  randomizeFleet(): void {
    this.requirePhase('setup');
    this.playerFleet = randomFleet(this.rng);
  }

  unplacedClasses(): ShipClass[] {
    return SHIP_CLASSES.filter((c) => !this.playerFleet.some((s) => s.shipClass === c));
  }

  canStart(): boolean {
    return this.phaseValue === 'setup' && isCompleteFleet(this.playerFleet);
  }

  start(): void {
    if (!this.canStart()) throw new Error('Place all five Ships before starting');
    this.oceans = {
      player: new OceanGrid(this.playerFleet),
      opponent: new OceanGrid(randomOpponentFleet(this.rng)),
    };
    this.setPhase('battle');
  }

  // Battle Phase

  /** The Side's own Ocean Grid. */
  ocean(side: SideId): OceanGrid {
    if (!this.oceans) throw new Error('The battle has not started');
    return this.oceans[side];
  }

  /** The Side's Target Grid: its Shots at the other Side. */
  target(side: SideId): TargetGrid {
    return this.targets[side];
  }

  statsFor(side: SideId): SideStats {
    return { ...this.stats[side] };
  }

  /** Accuracy in [0, 1], or 0 before the first Shot. */
  accuracy(side: SideId): number {
    const s = this.stats[side];
    return s.shots === 0 ? 0 : s.hits / s.shots;
  }

  canFire(cell: Cell): boolean {
    return (
      this.phaseValue === 'battle' &&
      this.turnSide === 'player' &&
      !this.targets.player.isTried(cell) &&
      !this.ocean('opponent').hasShot(cell)
    );
  }

  /** The Player's Shot. Throws when it is not the Player's Turn or the Cell was tried. */
  fire(cell: Cell): Result {
    this.requirePhase('battle');
    if (this.turnSide !== 'player') throw new Error("It is not the Player's Turn");
    return this.shoot('player', cell);
  }

  /** The Computer Opponent takes its Turn. */
  opponentTurn(): ShotEvent {
    this.requirePhase('battle');
    if (this.turnSide !== 'opponent') throw new Error("It is not the Computer Opponent's Turn");
    const cell = chooseShot(this.difficulty, this.targets.opponent, this.rng);
    const result = this.shoot('opponent', cell);
    return { side: 'opponent', cell, result, turn: this.turnCount };
  }

  private shoot(side: SideId, cell: Cell): Result {
    const other: SideId = side === 'player' ? 'opponent' : 'player';
    const result = this.ocean(other).receiveShot(cell);
    this.targets[side].record(cell, result);
    this.stats[side].shots++;
    if (result.kind !== 'miss') this.stats[side].hits++;
    this.turnCount++;
    this.emit('result', { side, cell, result, turn: this.turnCount });
    if (this.ocean(other).allSunk()) {
      this.winnerValue = side;
      this.setPhase('victory');
    } else {
      this.turnSide = other;
    }
    return result;
  }

  private setPhase(phase: Phase): void {
    this.phaseValue = phase;
    this.emit('phase', phase);
  }

  private requirePhase(phase: Phase): void {
    if (this.phaseValue !== phase) throw new Error(`Not allowed in the ${this.phaseValue} phase`);
  }
}
