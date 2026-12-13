# Putt Lab

A nine-hole mini golf game in a flat pastel, low-poly look, with a level editor. TypeScript and an HTML
canvas, built with Vite. No game engine: the ball physics (friction, wall bounces, slopes, sand and a cup
that only takes a slow ball) run at a fixed step, so every shot plays out the same way every time.

## Run it

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```sh
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173).

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the game on a local dev server, reloading as you edit the code |
| `npm run build` | Builds the finished game into `dist/`, ready to put on any static web host |
| `npm run check` | Type-checks, runs the tests and builds: what CI runs on every push |
| `npm test` | Just the tests |

### Address options

| Add to the address | What it does |
| --- | --- |
| `?hole=4` | Starts on hole 4 (1 to 9) |
| `?edit=1` | Opens the level editor straight away (works with `?hole=N`) |
| `?debug=1` | Starts with the physics debug view on |

## Playing

Press on the ball, pull back, and let go: the ball goes the opposite way to your pull, and the further you
pull, the harder the shot. Hole out and the scorecard shows how you did against par; click to go on to
the next hole. After hole 9 the final card gives your total, with a Play again button.

| Key | What it does |
| --- | --- |
| Drag from the ball | Aim and putt |
| Esc | Cancel the shot you're lining up |
| R | Back to the tee on this hole |
| Tab (hold) | Show the scorecard |
| D | Physics debug view: ball path, speeds, forces, walls |
| E | Open the level editor on this hole |
| Enter or Space | Play again, on the final card |

### The course

| Hole | Name | Par | What it's about |
| --- | --- | --- | --- |
| 1 | Practice | 3 | A block in the way, a slope strip and a sand trap behind the cup |
| 2 | Dogleg | 3 | A long fairway that turns up to the cup, with a diamond in the corner |
| 3 | Gate | 3 | Two rooms joined by a narrow neck |
| 4 | Hairpin | 4 | Too far to get round in one: bank into the top arm, then putt back |
| 5 | Bumpers | 3 | A diamond on the line to the cup and two blocks guarding it |
| 6 | Downhill | 2 | The green falls towards the cup and funnels onto its line |
| 7 | Bunkers | 3 | Sand wraps the front of the cup and waits behind it |
| 8 | Side hill | 3 | The whole green leans towards a trap; aim high |
| 9 | Fort | 4 | The cup sits in a U of wall that opens away from the tee |

Every par is checked by the tests: each hole has a recorded route that holes out within par, par 2 holes
can be aced with a straight putt, and nothing at all aces a par 4.

## The level editor

Press E (or add `?edit=1`) to edit the hole you're on. Everything snaps to a 20 px grid, and the editor
checks the hole as you go: a tee or cup somewhere it can't be (off the green, in a wall, inside a block,
in sand), a twisted green, or a shape off the edge turns red, with the reason at the bottom of the screen.

Your edits never change the nine holes of the round. Each hole you edit is kept as a draft in your browser
(localStorage), so it's still there next time you open the editor on that hole.

| Do this | To |
| --- | --- |
| Drag the tee, the cup or a corner square | Move it |
| Double-click an edge of the green | Add a corner there |
| Right-click a corner | Remove it (the green keeps at least 3) |
| Drag on open green | Draw with the current tool: a block, a sand trap or a slope |
| Drag a block, trap or slope | Move it |
| Delete or Backspace | Remove the selected shape |
| B, S, L (or the toolbar) | Block, Sand or Slope tool |
| Arrow keys | Point the selected slope downhill that way |
| `[` and `]` | Make the selected slope gentler or steeper |
| `-` and `+` (or the buttons) | Par down or up |
| Esc | Undo the drag you're in the middle of |
| P | Test play the edited hole (Esc comes back to the editor as you left it) |
| Export, or Ctrl+S | Download the hole as a `.json` file |
| Import, or Ctrl+O | Load a hole file; a file that isn't a valid hole is turned away and nothing changes |
| Reset (click twice) | Throw away your edits and go back to the original hole |
| E | Back to playing the round |

Hole files are plain JSON with a `"format": "putt-lab-hole"` header, so you can share them, keep them in
version control, or edit them by hand.

## For developers

```
src/core/     the game itself, no DOM: physics, cup, slopes, sand, holes, scoring, hole checks
src/game/     playing: a hole (Play), the round (Round), input, the loop, window.putt
src/editor/   the level editor's state (Editor) and the hole file format, no DOM
src/render/   everything drawn on the canvas
tests/        Vitest tests for all of the above
scripts/      headless Chrome scripts that drive the real game
```

The scripts in `scripts/` play the game in a headless copy of the Chrome installed on your computer
(through `playwright-core`) and save screenshots to `shots/`:

| Command | What it does |
| --- | --- |
| `npm run smoke` | Loads the game and checks the basics: no page errors, keys, address options |
| `npm run play:hole -- 1 9` | Plays holes 1 to 9 with the real mouse, checking the scorecard and the final card |
| `npm run try:edit` | Drags the tee, cup and corners in the editor, and checks the live warnings |
| `npm run try:shapes` | Draws, moves and deletes blocks and sand traps |
| `npm run try:test` | Adds a slope to hole 3 and test-plays a putt that bends on it |
| `npm run try:file` | Exports hole 3, imports it back, and tries some bad files |
| `npm run find:route -- 3` | Searches for shots that hole a hole, to help set a fair par |
| `npm run shot -- "?hole=5"` | Takes a screenshot |

For scripted takes, `window.putt` is a read-only snapshot of the game: the ball's position and speed,
strokes, the hole and par, the scorecard, the editor's mode, tool and warnings, and the positions of the
tee, cup and corners in screen pixels, ready for a script to drag.

---

© 2026 Tiny Moosh Games Inc.
