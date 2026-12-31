# Walkthrough

## Starting

On the title choose: against the computer or two players, the level, your colour (`C`), and the opening (`B`).

- **Usual opening:** the normal start.
- **Opening by lot:** three moves drawn at random, kept only if the position is still about even. These moves cannot be taken back.

## Rules

American checkers, as the game plays them:

- Red moves first.
- A man moves one square diagonally forward, and jumps only forward.
- A man that reaches the far row becomes a king, and the move ends there.
- A king moves and jumps one square at a time, forward and back.
- If you can jump, you must. A piece keeps jumping while it can. You may choose which jump to take, even if another takes more pieces.
- You win when the other side has no piece, or no move.
- It is a draw when a position comes up three times, or after forty moves each with no jump and no man moved.

## Playing

Space picks a piece, then each square it lands on. `U` takes back your last move (and the computer's reply). `H` suggests a move, using the strongest engine. When the game is over, `E` shows up to three of your moves that cost the most, and what was better. In a two player game it reviews Red.

## The opponents

| Level | How it plays |
| --- | --- |
| Gentle | Looks 2 moves ahead (one of each side) for up to 0.3 s, and slips now and then |
| Even | Up to 5 ahead, 0.7 s |
| Hard | As deep as it can in 1.6 s |
| Master | A faster search with a judgement of positions learned from its own games, 1.6 s |

All levels follow jumps to the end. The README reports that Master, given the same time as Hard, won 79 of 96 games, drew 16 and lost 1.

## Advice

- Keep your back row as long as you can. It stops the other side from making kings.
- The middle of the board is stronger than the edge.
- Before you move, look for the jumps your move allows. A forced jump can be used to set up two jumps of your own.
- When ahead in pieces, trade. When behind, avoid trades.
- A king in the two dead-end corners has one way out. Do not leave it there.
- Use the review to find the moment a game turned.

The game keeps a tally of wins, losses and draws for each level.
