// Builds a position from up to eight rows of text, the far row first: r and w are men, R and W are kings, red moves up.
const PIECE = { r: 1, R: 2, w: -1, W: -2 };
export const position = (side, ...rows) => ({
  side,
  b: Array.from({ length: 8 }, (_, r) => rows[r] ?? '').flatMap(row => [...row.padEnd(8, '.')].map(ch => PIECE[ch] ?? 0)),
});

export const at = (r, c) => r * 8 + c;
// A clock that moves on by `tick` milliseconds each time it is read.
export const ticking = tick => {
  let t = 0;
  return () => (t += tick);
};
