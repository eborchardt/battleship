# Battleship

A browser game of Battleship against a Computer Opponent. Hide your Fleet, then
take turns firing Shots until one Fleet is sunk.

Play it at <https://eborchardt.github.io/battleship/>.

## Run it

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

Open the address Vite prints, such as `http://localhost:5173/`.

## How to play

1. **Pick a Difficulty** on the menu, then choose **New Match**.
   - **Easy** fires at random Cells.
   - **Normal** hunts in a checkerboard pattern and finishes any Ship it hits.
   - **Hard** works out where your remaining Ships are most likely to be.
2. **Place your Fleet** on your Ocean Grid. There are five Ships: Carrier (5),
   Battleship (4), Cruiser (3), Submarine (3) and Destroyer (2). Ships can
   touch, but they can't overlap or hang off the grid. A placement that doesn't
   fit shows in red. **Randomize** places all five Ships for you, and your last
   layout is saved for the next Match.
3. **Start battle** when all five Ships are placed.
4. **Fire** at a Cell on the Target Grid. A ring is a Miss, a cross is a Hit,
   and a Ship is outlined when it's Sunk. Turns alternate after every Shot, hit
   or miss. Then the Computer Opponent fires at your Ocean Grid.
5. **Win** by sinking all five enemy Ships before they sink yours. The end
   screen shows your accuracy and shows where the enemy's surviving Ships were.

## Controls

| Action | Mouse | Keyboard |
| -- | -- | -- |
| Move the cursor | Hover | Arrow keys |
| Fire or place | Click | Enter or Space |
| Pick a Ship to place | Click it in the dock | 1–5, or Tab to the dock |
| Rotate a Ship | Right-click or scroll the wheel | R |
| Move a placed Ship | Drag it | Pick it with 1–5, then place it again |
| Remove the picked Ship | | Delete |
| Randomize the Fleet | Randomize button | Shift+R |
| Mute or unmute | Speaker button | M |
| Open the menu (pauses the game) | Menu button | Esc |

On a phone or tablet, drag Ships with your finger and tap to fire.

Wins and losses are kept per Difficulty on the menu screen, in this browser
only.

## Development

| Command | What it does |
| -- | -- |
| `npm test` | Runs the engine and Computer Opponent tests |
| `npm run typecheck` | Type-checks the project |
| `npm run build` | Builds a static site into `dist/` |

Every push to `main` runs the tests, builds the site and publishes it to GitHub
Pages through `.github/workflows/pages.yml`.

[PLAN.md](PLAN.md) records the design decisions, and
[GLOSSARY.md](GLOSSARY.md) defines the game terms.
