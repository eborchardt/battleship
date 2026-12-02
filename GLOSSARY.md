# Battleship

A two-sided naval guessing game: a human Player and the Computer Opponent each hide a Fleet and take turns firing Shots to sink the other's Fleet.

## Participants

**Player**:
The human playing the game.
_Avoid_: User, human, P1

**Computer Opponent**:
The automated side that places its own Fleet and fires Shots against the Player.
_Avoid_: AI, CPU, bot, enemy

**Side**:
Either participant (Player or Computer Opponent), together with its Fleet, Ocean Grid and Target Grid.
_Avoid_: Team, player (for the computer)

**Difficulty**:
How well the Computer Opponent chooses its Shots: Easy, Normal or Hard. Difficulty never grants knowledge of hidden Ship positions.
_Avoid_: Level, skill

## Grids and cells

**Cell**:
One square of a grid, addressed by a column letter (A–J) and a row number (1–10), such as `B7`.
_Avoid_: Square, tile, space, coordinate

**Ocean Grid**:
A Side's own 10×10 grid, holding its Fleet and showing the Shots the other Side fired at it.
_Avoid_: Board, home board, my board

**Target Grid**:
A Side's record of the Shots it fired at the other Side's Ocean Grid and their Results. It never shows unsunk enemy Ships.
_Avoid_: Board, enemy board, tracking board, radar

**Cursor**:
The Cell the Player has selected with the keyboard or pointer on the active grid.
_Avoid_: Focus, selection, hover

## Fleet

**Fleet**:
The five Ships one Side owns: one of each Ship Class.
_Avoid_: Navy, ships

**Ship Class**:
A named Ship type with a fixed length: Carrier (5), Battleship (4), Cruiser (3), Submarine (3), Destroyer (2).
_Avoid_: Ship type, kind

**Ship**:
One Ship Class placed on an Ocean Grid at a bow Cell with an Orientation.
_Avoid_: Boat, vessel, piece

**Orientation**:
Whether a Ship runs horizontally (bow to the left) or vertically (bow at the top).
_Avoid_: Direction, rotation

**Placement**:
Putting a Ship on the Ocean Grid. A Placement is legal when every Cell is inside the grid and no Cell is shared with another Ship; Ships may touch.
_Avoid_: Deployment, positioning

## Play

**Setup Phase**:
The phase in which the Player places the Fleet; it ends when all five Ships are placed and the Player starts the battle.
_Avoid_: Placement mode, deployment phase

**Battle Phase**:
The phase in which the Sides alternate Turns until one Fleet is sunk.
_Avoid_: Game mode, play phase

**Turn**:
One Side firing exactly one Shot. Turns alternate whatever the Result.
_Avoid_: Move, round

**Shot**:
Firing at one Cell of the other Side's Ocean Grid. A Side cannot fire at the same Cell twice.
_Avoid_: Attack, guess, fire, strike

**Result**:
The outcome of a Shot: Miss, Hit, or Sunk.
_Avoid_: Outcome, response

**Hit**:
A Result where the Shot landed on a Ship that still has unhit Cells.

**Miss**:
A Result where the Shot landed on an empty Cell.
_Avoid_: Splash, water

**Sunk**:
A Result where the Shot hit the last unhit Cell of a Ship. A Sunk Result names the Ship Class.
_Avoid_: Destroyed, killed

**Victory**:
The end of the game, when every Ship of one Side is Sunk; the other Side wins.
_Avoid_: Win state, game over

**Match**:
One game from Setup Phase to Victory.
_Avoid_: Game, round, session
