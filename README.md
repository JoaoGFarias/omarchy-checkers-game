# Checkers

Classic checkers for [Omarchy](https://omarchy.org) Game Vibes, against the computer or a friend at the same keyboard.

![A king about to jump](screenshot.png)

- Four levels. The computer thinks in the background, so the board never stutters. Master, and the hints, use a faster engine that learned to judge positions from games against itself: given the same time it won 79 of 96 games against Hard, drew 16 and lost 1. `scripts/train.mjs` is how it learned.
- After a game, a review shows the moves that cost you most, and what was better.
- Start from the usual position, or from three opening moves drawn by lot that leave the game even.
- American rules: men move and jump forward, kings both ways, and a jump must be taken.
- Hints, undo, and a saved game that waits for you.
- Red's pieces have a ring set into them, so the sides can be told apart in themes where the two colours are close.
- A draw is called when a position comes up three times, or after forty moves each with no jump and no man moved.

The [story](docs/STORY.md) and the [walkthrough](docs/WALKTHROUGH.md) give everything away. [TECHNICAL.md](docs/TECHNICAL.md) says how it is built.

**[Play in the browser](https://lantern-row-games.github.io/checkers/)**, with nothing to install. It needs a keyboard, a mouse or a gamepad.

## Install

```bash
omarchy games vibes install https://github.com/lantern-row-games/omarchy-checkers-game.git
```

It then appears in Game Vibes as **Checkers**. To remove it: `omarchy games vibes remove checkers`.

## Play

| Key | What it does |
| --- | --- |
| Arrows or WASD | Move the cursor |
| Space | Pick a piece, then where it lands |
| H | Suggest a move |
| U | Take back your last move |
| B | The usual start, or an opening drawn by lot, on the title |
| E | Review the game, once it is over; then ← → to look through it, X to leave |
| G | Give up, when paused (press twice) |
| I | Read out where things stand |
| O | Options, when paused or on the title |
| Esc or P | Pause, resume, or go back to the list |
| M | Sound on or off. The volumes are in the options |

Every key and every gamepad button can be changed, in the options (`O`) under Controls: two keys and one button for each action. If something else already had the key, the two swap. Button names follow the gamepad: PlayStation, Xbox, Nintendo, or numbers for any other. `Esc` always pauses.

With a gamepad, the stick or the cross stands for the arrows. A picks and moves, B lets go, X suggests, Y takes back, the left trigger reads out, Start pauses. On the title, pause, end and options screens the stick or the cross goes from button to button, A presses and B goes back.

One HTML file drawn with three.js, with nothing to download. It follows your Omarchy theme.

## For everyone

- English, Portuguese, Spanish, French, German and Chinese (Simplified). It follows your system, or choose in the options. The translations were made by an AI and no native speaker has checked them yet, so corrections are welcome.
- Playable by keyboard alone, with a gamepad, or with a mouse. The board, the turns and the results are also there for screen readers, though this has been checked only by automated tests so far.
- Options (O) for less movement and no glow. Less movement is the default if your system asks for it. Text colours are adjusted where a theme would make them hard to read.
- If something goes wrong, the options have a log to look at or save. It stays on your computer, and leaves out file paths.

## Working on it

Change the parts in `src/`, then run `npm run build` to put them together into `index.html`. There is nothing to install.

- `npm test` runs the unit tests and checks that `index.html` is up to date.
- `npm run coverage` and `npm run mutation` hold the rules and the computer player in `src/rules.js`, and what all these games share in `src/shared/kit.js`, to 100% coverage and a 100% mutation score.
- All texts are in `src/words.js` and `src/shared/words.js`, one block for each language.
- `npm run browser` plays the game in a headless browser.

## Notes

It makes no network requests. Built with Claude Code.

Help is welcome, also without writing code: see [CONTRIBUTING.md](CONTRIBUTING.md).

Licensed under the [MIT licence](LICENSE). The frame around the game (menus, input, loop) grew out of Omarchy's game template, also under the MIT licence, with its own notice in `LICENSE-omarchy`.
