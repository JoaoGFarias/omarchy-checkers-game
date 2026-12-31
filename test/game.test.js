import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkersCore, checkersGame } from '../src/rules.js';
import { position } from '../testlib/helpers.js';

const core = checkersCore();
const game = checkersGame(core);
const E = '........';
const META = { two: 0, level: 2, me: 1, lot: 0 };
const first = p => core.moves(p)[0];
const playOn = (n, times) => {
  for (let i = 0; i < times; i++) game.advance(n, first(n.p));
  return n;
};

const setUp = p => ({ ...game.replay([], META), p, turn: p.side > 0 ? 0 : 1, seen: [core.key(p)] });

test('a new game has no moves and red to play', () => {
  const p = core.start();
  assert.deepEqual(game.replay([], META), { ...META, list: [], p, seen: [core.key(p)], quiet: 0, turn: 0 });
});

test('advancing keeps the moves, the positions and the turn', () => {
  const n = game.replay([], META);
  const a = first(n.p);
  game.advance(n, a);
  assert.deepEqual([n.turn, n.list, n.seen.length, n.seen[1]], [1, [a], 2, core.key(n.p)]);
  playOn(n, 1);
  assert.deepEqual([n.turn, n.list.length, n.seen.length], [0, 2, 3]);
  assert.deepEqual(game.replay(n.list, META), n);
});

test('quiet moves are counted for kings, and start again after a man moves or a jump', () => {
  const n = setUp(position(1, E, E, E, '...R....', E, E, 'w.......', '......W.'));
  game.advance(n, { from: 27, path: [18], caps: [] });
  game.advance(n, { from: 62, path: [53], caps: [] });
  assert.equal(n.quiet, 2);
  game.advance(n, { from: 18, path: [27], caps: [] });
  game.advance(n, { from: 48, path: [57], caps: [] });
  assert.equal(n.quiet, 0);
  const j = setUp(position(1, E, E, '...w....', '..R.....', E, 'w.......'));
  j.quiet = 9;
  game.advance(j, { from: 26, path: [12], caps: [19] });
  assert.equal(j.quiet, 0);
});

test('a saved game comes back as it was', () => {
  const n = playOn(game.replay([], META), 9);
  const saved = JSON.parse(JSON.stringify({ list: n.list, two: 0, level: 2, me: 1 }));
  assert.deepEqual(game.restore(saved), n);
  assert.deepEqual(
    [{ two: 1 }, { two: 0, level: 7, me: 0 }, { level: 0, me: true, lot: 1 }].map(m => {
      const { two, level, me, lot } = game.restore({ list: saved.list, ...m });
      return [two, level, me, lot];
    }),
    [
      [1, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 3],
    ],
  );
});

test('a save that is empty, damaged or not legal is refused', () => {
  const good = first(core.start());
  for (const bad of [
    null,
    undefined,
    5,
    {},
    { list: 'x' },
    { list: [] },
    { list: [null] },
    { list: [good, good] },
    { list: [{ ...good, caps: [1] }] },
  ])
    assert.equal(game.restore(bad), null, JSON.stringify(bad));
});

test('the game is over when the side to move has no pieces, or none that can move', () => {
  assert.deepEqual(game.verdict(setUp(position(1, 'w'))), { winner: 1, why: 'gone' });
  assert.deepEqual(game.verdict(setUp(position(-1, E, E, E, E, E, E, '.r......', 'w.......'))), { winner: 0, why: 'blocked' });
  assert.equal(game.verdict(setUp(core.start())), null);
});

test('it is a draw the third time a position comes up', () => {
  const n = setUp(core.start());
  const k = n.seen[0];
  n.seen = [k, 'other', k];
  assert.equal(game.verdict(n), null);
  n.seen = [k, 'other', k, 'other', k];
  assert.deepEqual(game.verdict(n), { winner: null, why: 'repeated' });
  n.seen = ['other', 'other', 'other', k];
  assert.equal(game.verdict(n), null);
});

test('it is a draw after eighty quiet moves', () => {
  const n = setUp(core.start());
  n.quiet = 79;
  assert.equal(game.verdict(n), null);
  n.quiet = 80;
  assert.deepEqual(game.verdict(n), { winner: null, why: 'quiet' });
});

test('undo goes back one move with two players, and to your own turn against the computer', () => {
  const left = (length, two, me, lot = 0) => game.undoTo({ list: Array(length), two, me, lot });
  assert.deepEqual([left(0, 1, 0), left(1, 1, 0), left(4, 1, 0)], [-1, 0, 3]);
  assert.deepEqual([left(0, 0, 0), left(1, 0, 0), left(2, 0, 0), left(3, 0, 0), left(4, 0, 0)], [-1, 0, 0, 2, 2]);
  assert.deepEqual(
    [left(3, 1, 0, 3), left(4, 1, 0, 3), left(4, 0, 1, 3), left(5, 0, 1, 3), left(4, 0, 0, 3), left(5, 0, 0, 3)],
    [-1, 3, 3, 3, -1, 4],
    'moves drawn by lot stay',
  );
  assert.deepEqual([left(0, 0, 1), left(1, 0, 1), left(2, 0, 1), left(3, 0, 1), left(4, 0, 1)], [-1, -1, 1, 1, 3]);
});
