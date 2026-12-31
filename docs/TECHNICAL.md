# How it is built

`npm run build` puts the parts named in `src/page.html` together into one `index.html`, without `import` lines and the word `export`. `'@file mind.bin'` in the source is replaced by that file as base64. The page loads three.js from the folder above. All names share one scope, and the build fails if two parts use the same one.

## The parts

| File | What it does |
| --- | --- |
| `src/rules.js` | The rules, the computer player for Gentle to Hard, opening by lot, the review, saved games and verdicts |
| `src/mind.js` | The Master engine: a search over the 32 dark squares and the learned judgement |
| `src/mind.bin` | The numbers the engine learned |
| `src/table.js` | The table and candles in 3D, the computer's thread, scene steps, the title, giving up, the end of a game |
| `src/game.js` | The board and pieces in 3D, input, turns, hints, review and the panels |
| `src/words.js` | All texts of this game |
| `src/page.html` | The page and its styles |

`rules.js` and `mind.js` draw nothing and are tested.

## The shared frame

`src/shared/` holds what the Game Vibes games by this author have in common.

| File | What it does |
| --- | --- |
| `kit.js` | What can be tested without a page: picking the language, joining sentences, colour contrast, the log book, lowering sharpness on a slow computer, lines for a screen reader, the gamepad |
| `binds.js` | Changing keys and gamepad buttons |
| `base.js` | The 3D renderer and camera, theme colours, saves, language, keys, gamepad, pointer and sound |
| `aid.js` | Options, the controls screen, screen readers, and what happens when something breaks |
| `effects.js` | Glow, music and slow motion |
| `loop.js` | Screens, rounds and the loop: keys, then the game's steps, then the picture |
| `log.js`, `words.js` | The log, and the texts every game shares |

## The computer player

`checkersCore`, `checkersMind` and `mindNumbers` are self-contained. The page hands their text to a worker, so they must not use anything outside themselves. Scores are in hundredths of a man.

`scripts/train.mjs` teaches the engine: `play` adds games it plays against itself to a file, and `learn` fits `src/mind.bin` to such files.

## State and saves

A game is its list of moves. Restoring plays the list again and refuses a move that is not legal.

Saves are in the browser's storage under `omarchy-game:checkers:`. `state` is the game, removed when it ends. `options` holds the title choices and `tally` the results. The shared frame keeps language, comfort, sound, keys and a log.

## Adding a level

Levels 0 to 2 are entries in `LEVELS` in `rules.js`; level 3 is the engine. A new one also needs a button, its texts in six languages and the range check in `checkersGame`.

## Tests

- `npm test`: checks that `index.html` is up to date, then unit tests. Some results are compared with recordings; `npm run record` makes new ones.
- `npm run coverage`: 100% of lines, branches and functions of `rules.js`, `mind.js` and two shared files.
- `npm run mutation`: fails if a change to them goes unnoticed. Needs Node 24 or newer.
- `npm run browser`: plays in a headless browser. Needs `playwright-cli`.

## Known limits

- The translations were made by an AI and no native speaker has checked them.
- Screen reader support has been checked only by automated tests.
- The computer thinks against a clock, so its strength depends on the computer's speed.
- The review looks only 6 moves deep and uses the Hard engine's judgement, not Master's.
