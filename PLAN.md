# Battleship implementation plan

Terms follow [GLOSSARY.md](GLOSSARY.md).

## Decision log

Every decision was answered in the Player's best interest, as requested.

### Round 1: scope

| # | Question | Decision |
| -- | -- | -- |
| Q1 | Where does it run? | In the browser, as a local web app. No install beyond Node, which is already present (v22). |
| Q2 | Where does it live? | `C:\Users\eborc\jet-desk\workspace\battleship`. JetDesk ignores `workspace/`, so the game stays out of the shared repo; it gets its own nested Git repo for history. |
| Q3 | Which rules? | Classic: 10×10 grid, five Ships (5/4/3/3/2), one Shot per Turn, Turns alternate on every Result, Ships may touch, Sunk names the Ship Class. |
| Q4 | How many Difficulties? | Three: Easy, Normal (default), Hard. |
| Q5 | Multiplayer? | No. Player against the Computer Opponent only. |

### Round 2: stack, look and input (unblocked by Q1–Q4)

| # | Question | Decision |
| -- | -- | -- |
| Q6 | Stack? | Vite + TypeScript, no UI framework. A pure game engine module with no DOM access; a thin UI layer on top. Vitest for tests. |
| Q7 | Visual direction? | Dark "sonar console" theme: deep navy background, glass panels, cyan accent for the Player, coral accent for hits, Inter font, CSS grid boards, subtle radial sonar sweep on the Target Grid. A light theme follows `prefers-color-scheme`. |
| Q8 | Animation? | Shot ripple on Miss, burst and glow on Hit, ship outline reveal on Sunk, short fade between phases. All disabled under `prefers-reduced-motion`. |
| Q9 | Mouse input? | Hover previews, click to fire. In Setup: drag a Ship from the dock onto the grid, right-click or wheel to rotate, drag a placed Ship to move it. |
| Q10 | Keyboard input? | Arrow keys move the Cursor, Enter or Space fires or places, R rotates, 1–5 or Tab picks a Ship in Setup, Delete removes the selected Ship, Shift+R randomizes the Fleet, M mutes, Esc opens the menu. Pointer and keyboard share one Cursor, so switching mid-Turn never desyncs. |
| Q11 | Sound? | Small synthesized Web Audio effects (fire, splash, hit, sink, victory), no audio files. On by default at low volume, M toggles it, the choice is remembered. |
| Q12 | Layout? | Ocean Grid and Target Grid side by side on wide screens, stacked with the Target Grid first on narrow screens. Grids scale to the viewport. |

### Round 3: behavior details (unblocked by Q6–Q12)

| # | Question | Decision |
| -- | -- | -- |
| Q13 | Computer Opponent strategy? | Easy: random untried Cell. Normal: hunt and target, with checkerboard parity while hunting. Hard: probability density over all legal Placements of the remaining Ships, weighted toward unresolved Hits. None of them reads hidden Ship positions. |
| Q14 | Computer Opponent pacing? | A 500–900 ms "thinking" delay before its Shot, so the Player can follow it; the Player cannot fire during it. |
| Q15 | Computer Opponent Fleet placement? | Random legal Placement, rejecting layouts where all Ships sit on the edge or are packed together. |
| Q16 | Setup helpers? | Randomize Fleet, Clear, and a "Start battle" button enabled only when all five Ships are placed. Illegal Placements preview in red and cannot be dropped. |
| Q17 | Feedback during battle? | A status line ("Your Turn", "Hit on C5", "You sunk their Cruiser"), a Fleet status panel for each Side showing Sunk Ship Classes, and a Shot and Hit counter. |
| Q18 | Victory screen? | Shows the winner, accuracy and Turn count, reveals the Computer Opponent's unsunk Ships, and offers "Rematch" (same Difficulty) and "Change Difficulty". |
| Q19 | Persistence? | `localStorage` only for preferences (Difficulty, mute, last Fleet layout) and win/loss stats per Difficulty, wrapped so the game works without it. No mid-Match save. |
| Q20 | Accessibility? | Each grid is an ARIA grid with labeled Cells ("B7, Hit"); a live region announces every Result; visible focus ring on the Cursor; Hit and Miss differ by shape, not only color. |

### ADRs

None. No decision is both hard to reverse and surprising; the engine/UI split
keeps the stack and the strategies replaceable.

## Architecture

```
battleship/
├── index.html
├── src/
│   ├── engine/            pure TypeScript, no DOM
│   │   ├── types.ts       Cell, ShipClass, Ship, Orientation, Result, Phase
│   │   ├── fleet.ts       Ship Classes, legal Placement, random Fleet
│   │   ├── grid.ts        Ocean Grid state, receiving a Shot
│   │   ├── match.ts       phases, Turn order, Victory
│   │   └── opponent/      easy.ts, normal.ts, hard.ts behind one chooseShot()
│   ├── ui/
│   │   ├── app.ts         screen routing: menu, Setup, Battle, Victory
│   │   ├── grid-view.ts   renders a grid, owns Cursor, pointer and keys
│   │   ├── setup-view.ts  dock, drag, rotate, randomize
│   │   ├── battle-view.ts status line, Fleet panels, Computer Opponent pacing
│   │   ├── sound.ts       Web Audio effects
│   │   └── storage.ts     guarded preferences and stats
│   └── styles/            tokens.css, layout.css, grid.css, animations.css
└── tests/                 Vitest suites for the engine and opponents
```

The engine exposes a `Match` object: `placeShip`, `randomizeFleet`, `start`,
`fire(cell)`, `opponentTurn()`, and events for each Result. The UI only reads
state and calls these methods.

## Build steps

1. Scaffold Vite + TypeScript + Vitest, initialize Git.
2. Engine, test first: Placement legality, Shot Results, Sunk detection, Turn
   order, Victory.
3. Computer Opponent strategies, with tests: never repeats a Cell, Normal
   finishes a Ship it has hit, Hard averages fewer Shots than Normal over 500
   simulated Matches.
4. Design tokens and static layout of both grids in both themes.
5. Setup Phase UI: dock, drag and drop, keyboard placement, rotation,
   randomize.
6. Battle Phase UI: firing by click and keys, Computer Opponent pacing, status
   line, Fleet panels, animations.
7. Victory screen, rematch, stats, sound, preferences.
8. Accessibility pass and a browser check of a full Match by mouse only and by
   keyboard only, at desktop and phone widths.

## Done when

- `npm test` passes.
- A full Match can be played with only the mouse and with only the keyboard.
- Each Difficulty behaves as described in Q13.
- The layout works from 360 px wide up, in light and dark themes.
