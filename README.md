# Checkers

Classic checkers for [Omarchy](https://omarchy.org) Game Vibes, against the computer or a friend at the same keyboard.

![A king about to jump](screenshot.png)

- Three levels. The computer thinks in the background, so the board never stutters.
- American rules: men move and jump forward, kings both ways, and a jump must be taken.
- Hints, undo, and a saved game that waits for you.
- A draw is called when a position comes up three times, or after forty moves each with no jump and no man moved.

## Play

| Key | What it does |
| --- | --- |
| Arrows or WASD | Move the cursor |
| Space | Pick a piece, then where it lands |
| H | Suggest a move |
| U | Take back your last move |
| Esc or P | Pause, resume, or go back to the list |
| M | Sound on or off |

One HTML file drawn with three.js, with nothing to download. It follows your Omarchy theme.

## Working on it

Change the parts in `src/`, then run `npm run build` to put them together into `index.html`. There is nothing to install.

- `npm test` runs the unit tests and checks that `index.html` is up to date.
- `npm run coverage` and `npm run mutation` hold the rules and the computer player, in `src/rules.js`, to 100% coverage and a 100% mutation score.
- `npm run browser` plays the game in a headless browser.
