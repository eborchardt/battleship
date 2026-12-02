import { type Difficulty, Match } from '../engine';
import { BattleView } from './battle-view';
import { createAnnouncer, h } from './dom';
import { SetupView } from './setup-view';
import { sound } from './sound';
import { type Prefs, loadPrefs, loadStats, recordResult, savePrefs } from './storage';

interface Screen {
  el: HTMLElement;
  onKey(e: KeyboardEvent): boolean;
  focus(): void;
  destroy(): void;
}

const DIFFICULTY_TEXT: Record<Difficulty, string> = {
  easy: 'Fires at random untried Cells.',
  normal: 'Hunts with a checkerboard, then finishes the Ships it hits.',
  hard: 'Weighs every legal Placement of the Ships still afloat.',
};

/** Screen routing: menu, Setup, Battle and the Victory dialog. */
export class App {
  private readonly prefs: Prefs = loadPrefs();
  private readonly announcer = createAnnouncer();
  private readonly main = h('main');
  private readonly badge = h('span', { class: 'badge' });
  private readonly muteBtn = h('button', { class: 'btn icon-btn', type: 'button' });
  private readonly pauseDialog = h('dialog', { 'aria-labelledby': 'pause-title' });
  private readonly victoryDialog = h('dialog', { 'aria-labelledby': 'victory-title' });
  private screen: Screen | null = null;
  private battle: BattleView | null = null;
  private match: Match | null = null;

  constructor(private readonly root: HTMLElement) {
    sound.muted = this.prefs.muted;
    const menuBtn = h('button', { class: 'btn', type: 'button', text: 'Menu', 'aria-keyshortcuts': 'Escape' });
    menuBtn.addEventListener('click', () => this.openPause());
    this.muteBtn.addEventListener('click', () => this.toggleMute());
    this.muteBtn.setAttribute('aria-keyshortcuts', 'M');

    const header = h('header', { class: 'topbar' }, [
      h('h1', {}, ['Battle', h('span', { text: 'ship' })]),
      this.badge,
      this.muteBtn,
      menuBtn,
    ]);
    root.replaceChildren(header, this.main, this.pauseDialog, this.victoryDialog, this.announcer.el);

    this.pauseDialog.addEventListener('close', () => this.battle?.resume());
    document.addEventListener('keydown', (e) => this.onKey(e));
    this.renderMute();
    this.showMenu();
  }

  private announce = (text: string): void => this.announcer.say(text);

  private onKey(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.pauseDialog.open || this.victoryDialog.open) return;
    if ((e.target as HTMLElement).closest('input, textarea, select')) return;
    if (this.screen?.onKey(e)) {
      e.preventDefault();
      return;
    }
    if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      this.toggleMute();
    } else if (e.key === 'Escape' && this.match) {
      e.preventDefault();
      this.openPause();
    }
  }

  private toggleMute(): void {
    sound.muted = !sound.muted;
    this.prefs.muted = sound.muted;
    savePrefs(this.prefs);
    this.renderMute();
    this.announce(sound.muted ? 'Sound off' : 'Sound on');
    sound.play('place');
  }

  private renderMute(): void {
    this.muteBtn.textContent = sound.muted ? '🔇' : '🔊';
    this.muteBtn.setAttribute('aria-label', 'Sound');
    this.muteBtn.setAttribute('aria-pressed', String(!sound.muted));
    this.muteBtn.title = sound.muted ? 'Sound off (M)' : 'Sound on (M)';
  }

  private setScreen(screen: Screen): void {
    this.screen?.destroy();
    this.screen = screen;
    this.main.replaceChildren(screen.el);
    screen.focus();
  }

  private setDifficulty(d: Difficulty): void {
    this.prefs.difficulty = d;
    savePrefs(this.prefs);
    this.badge.textContent = d;
  }

  showMenu(): void {
    this.battle = null;
    this.match = null;
    this.badge.textContent = this.prefs.difficulty;
    const stats = loadStats();
    const group = h('fieldset', { class: 'choices' }, [h('legend', { text: 'Difficulty' })]);
    for (const d of ['easy', 'normal', 'hard'] as const) {
      const input = h('input', { type: 'radio', name: 'difficulty', value: d, checked: d === this.prefs.difficulty });
      input.addEventListener('change', () => this.setDifficulty(d));
      group.append(
        h('label', { class: 'choice' }, [
          input,
          h('span', {}, [d[0]!.toUpperCase() + d.slice(1), h('small', { text: DIFFICULTY_TEXT[d] })]),
        ]),
      );
    }
    const start = h('button', { class: 'btn primary', type: 'button', text: 'New Match' });
    start.addEventListener('click', () => this.newMatch());
    const table = h('table', { class: 'stats-table' }, [
      h('caption', { class: 'visually-hidden', text: 'Wins and losses' }),
      h('tr', {}, [h('th', { text: 'Difficulty' }), h('th', { text: 'Wins' }), h('th', { text: 'Losses' })]),
      ...(['easy', 'normal', 'hard'] as const).map((d) =>
        h('tr', {}, [
          h('td', { text: d[0]!.toUpperCase() + d.slice(1) }),
          h('td', { text: String(stats[d].wins) }),
          h('td', { text: String(stats[d].losses) }),
        ]),
      ),
    ]);
    const el = h('section', { class: 'screen' }, [
      h('div', { class: 'menu panel' }, [
        h('h2', { text: 'Hide your Fleet. Sink theirs.' }),
        group,
        start,
        table,
        h('p', {
          class: 'hint',
          text: 'Mouse: hover to aim, click to fire. Keyboard: arrows move, Enter fires, M mutes, Esc opens the menu.',
        }),
      ]),
    ]);
    this.setScreen({ el, onKey: () => false, focus: () => start.focus(), destroy: () => undefined });
  }

  newMatch(): void {
    this.victoryDialog.close();
    this.pauseDialog.close();
    this.battle = null;
    const match = new Match(this.prefs.difficulty);
    this.match = match;
    this.badge.textContent = match.difficulty;
    if (this.prefs.lastFleet) match.setFleet(this.prefs.lastFleet);
    this.setScreen(
      new SetupView(match, {
        announce: this.announce,
        onStart: (fleet) => {
          this.prefs.lastFleet = [...fleet];
          savePrefs(this.prefs);
          match.start();
          this.startBattle(match);
        },
      }),
    );
    this.announce(`Setup. Place your Fleet. Difficulty ${match.difficulty}.`);
  }

  private startBattle(match: Match): void {
    const battle = new BattleView(match, { announce: this.announce, onVictory: () => this.showVictory(match) });
    this.battle = battle;
    this.setScreen(battle);
    this.announce('Battle Phase. Your Turn. Fire at the Target Grid.');
  }

  private openPause(): void {
    if (this.pauseDialog.open || this.victoryDialog.open) return;
    this.battle?.pause();
    const resume = h('button', { class: 'btn primary', type: 'button', text: 'Resume' });
    const restart = h('button', { class: 'btn', type: 'button', text: 'Restart Match' });
    const menu = h('button', { class: 'btn', type: 'button', text: 'Main menu' });
    resume.addEventListener('click', () => this.pauseDialog.close());
    restart.addEventListener('click', () => this.newMatch());
    menu.addEventListener('click', () => {
      this.pauseDialog.close();
      this.showMenu();
    });
    this.pauseDialog.replaceChildren(
      h('h2', { id: 'pause-title', text: 'Menu' }),
      h('p', { class: 'hint', text: 'The Computer Opponent waits while this is open.' }),
      h('div', { class: 'actions' }, this.match ? [resume, restart, menu] : [resume, menu]),
    );
    this.pauseDialog.showModal();
    resume.focus();
  }

  private showVictory(match: Match): void {
    if (this.match !== match) return;
    const won = match.winner === 'player';
    recordResult(match.difficulty, won);
    sound.play(won ? 'victory' : 'defeat');
    this.battle?.reveal();
    const s = match.statsFor('player');
    const rematch = h('button', { class: 'btn primary', type: 'button', text: 'Rematch' });
    const change = h('button', { class: 'btn', type: 'button', text: 'Change Difficulty' });
    const view = h('button', { class: 'btn', type: 'button', text: 'View the grids' });
    rematch.addEventListener('click', () => this.newMatch());
    change.addEventListener('click', () => {
      this.victoryDialog.close();
      this.showMenu();
    });
    view.addEventListener('click', () => this.victoryDialog.close());
    this.victoryDialog.replaceChildren(
      h('h2', { id: 'victory-title', text: won ? 'Victory!' : 'Defeat' }),
      h('p', {
        text: won
          ? `You sank the Computer Opponent's Fleet on ${match.difficulty}.`
          : `The Computer Opponent sank your Fleet. Its remaining Ships are revealed on the Target Grid.`,
      }),
      h('div', { class: 'result-stats' }, [
        h('div', {}, [h('strong', { text: `${Math.round(match.accuracy('player') * 100)}%` }), 'Accuracy']),
        h('div', {}, [h('strong', { text: String(s.shots) }), 'Your Shots']),
        h('div', {}, [h('strong', { text: String(match.turns) }), 'Turns']),
      ]),
      h('div', { class: 'actions' }, [rematch, change, view]),
    );
    this.victoryDialog.showModal();
    rematch.focus();
    this.announce(won ? 'Victory! You sank their Fleet.' : 'Defeat. Your Fleet is sunk.');
  }

  get rootEl(): HTMLElement {
    return this.root;
  }
}
