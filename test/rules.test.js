import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkersCore } from '../src/rules.js';
import { at, position } from '../testlib/helpers.js';

const core = checkersCore();
const E = '........';
const short = list => list.map(m => `${m.from}>${m.path.join('>')}${m.caps.length ? ' x' + m.caps.join(',') : ''}`).sort();

test('a new board has twelve men a side on the dark squares, and red to move', () => {
  assert.deepEqual(core.start(), position(1, '.w.w.w.w', 'w.w.w.w.', '.w.w.w.w', E, E, 'r.r.r.r.', '.r.r.r.r', 'r.r.r.r.'));
});

test('the number of ways to play matches the published counts, move by move', () => {
  const count = (p, d) => (d ? core.moves(p).reduce((n, m) => n + count(core.play(p, m), d - 1), 0) : 1);
  [7, 49, 302, 1469, 7361].forEach((n, d) => assert.equal(count(core.start(), d + 1), n, `${d + 1} deep`));
});

test('men step diagonally forward, kings every way, and nobody onto a piece or off the board', () => {
  assert.deepEqual(short(core.moves(position(1, E, E, E, '..r.....'))), ['26>17', '26>19']);
  assert.deepEqual(short(core.moves(position(-1, E, E, E, '..w.....'))), ['26>33', '26>35']);
  assert.deepEqual(short(core.moves(position(1, E, E, E, '..R.....'))), ['26>17', '26>19', '26>33', '26>35']);
  assert.deepEqual(short(core.moves(position(1, 'R.......'))), ['0>9']);
  assert.deepEqual(short(core.moves(position(1, E, E, E, E, E, E, E, '.......R'))), ['63>54']);
  assert.deepEqual(short(core.moves(position(1, E, E, '.r......', 'r.......'))), ['17>10', '17>8']);
});

test('a jump must be taken, by whichever piece can', () => {
  const p = position(1, E, E, E, '...w....', '..r...r.', E, E, 'r.......');
  assert.deepEqual(short(core.moves(p)), ['34>20 x27']);
});

test('a jump needs an enemy to cross and an empty square to land on', () => {
  assert.deepEqual(short(core.moves(position(1, E, E, '....r...', '...r....', '..r.....'))), ['20>11', '20>13', '27>18', '34>25']);
  assert.deepEqual(short(core.moves(position(1, E, E, '....w...', '...w....', '..r.....'))), ['34>25']);
  assert.deepEqual(short(core.moves(position(1, E, '.w......', 'r.......'))), ['16>2 x9']);
  assert.deepEqual(short(core.moves(position(1, '.w......', 'r.......'))), []);
  assert.deepEqual(short(core.moves(position(1, E, 'w.......', '.r......'))), ['17>10']);
  assert.deepEqual(short(core.moves(position(1, E, '.......w', '......r.'))), ['22>13']);
});

test('men do not jump backwards, and kings do', () => {
  assert.deepEqual(short(core.moves(position(1, E, E, E, '..r.....', '...w....'))), ['26>17', '26>19']);
  assert.deepEqual(short(core.moves(position(1, E, E, E, '..R.....', '...w....'))), ['26>44 x35']);
  assert.deepEqual(short(core.moves(position(-1, E, E, E, '..w.....', '...r....'))), ['26>44 x35']);
});

test('a jump goes on while it can, and forks into every way on', () => {
  const p = position(1, E, '.w...w..', E, '...w....', '..r.....');
  assert.deepEqual(short(core.moves(p)), ['34>20>6 x27,13']);
  const fork = position(1, E, '...w.w..', E, '...w....', '..r.....');
  assert.deepEqual(short(core.moves(fork)), ['34>20>2 x27,11', '34>20>6 x27,13']);
});

test('a king jumps no piece twice, and may cross the square it started from', () => {
  const p = position(1, E, E, '..w.w...', E, '..w.w...', '...R....');
  assert.deepEqual(short(core.moves(p)), ['43>25>11>29>43 x34,18,20,36', '43>29>11>25>43 x36,20,18,34']);
});

test('a man that lands on the far row stops there, even with another jump ahead', () => {
  assert.deepEqual(short(core.moves(position(1, E, '..w.w...', '.r......'))), ['17>3 x10']);
  assert.deepEqual(short(core.moves(position(1, E, '..w.w...', '.R......'))), ['17>3>21 x10,12']);
  assert.deepEqual(short(core.moves(position(-1, E, E, E, E, E, '.w......', '..r.r...'))), ['41>59 x50']);
});

test('playing a move shifts the piece, lifts what it jumped, and passes the turn', () => {
  const p = position(1, E, '.w...w..', E, '...w....', '..r.....');
  const before = structuredClone(p);
  assert.deepEqual(core.play(p, core.moves(p)[0]), position(-1, '......R.', '.w......'));
  assert.deepEqual(p, before);
});

test('a man is crowned on the far row only, and a king stays a king', () => {
  assert.deepEqual(core.play(position(1, E, 'r.......'), { from: 8, path: [1], caps: [] }), position(-1, '.R......'));
  assert.deepEqual(core.play(position(1, E, E, 'r.......'), { from: 16, path: [9], caps: [] }), position(-1, E, '.r......'));
  assert.deepEqual(
    core.play(position(-1, E, E, E, E, E, E, 'w.......'), { from: 48, path: [57], caps: [] }),
    position(1, E, E, E, E, E, E, E, '.W......'),
  );
  assert.deepEqual(core.play(position(1, E, E, 'R.......'), { from: 16, path: [9], caps: [] }), position(-1, E, '.R......'));
  assert.deepEqual(core.play(position(1, '.R......'), { from: 1, path: [8], caps: [] }), position(-1, E, 'R.......'));
});

test('a position is known by its pieces and whose turn it is', () => {
  assert.equal(core.key(position(-1, 'rwRW')), '1-12-2' + '0'.repeat(60) + '-1');
});

// What a lone piece worth v comes to: its value, and the bonus for trading down with thirteen pieces gone.
const alone = v => v + Math.sign(v) * 13 * Math.min(4, Math.abs(v) / 60);
const lone = (piece, r, c, side = 1) => core.worth({ side, b: Array.from({ length: 64 }, (_, i) => (i === at(r, c) ? piece : 0)) });

test('a man is worth more the further on it is, on the back row, and in the middle', () => {
  assert.equal(lone(1, 7, 0), alone(109));
  assert.equal(lone(1, 1, 0), alone(118));
  assert.equal(lone(-1, 6, 1, -1), alone(118));
  assert.equal(lone(-1, 0, 1, -1), alone(109));
  assert.equal(lone(-1, 0, 1), alone(-109));
  for (const [r, c, bonus] of [
    [2, 3, 4],
    [5, 2, 4],
    [3, 5, 4],
    [2, 1, 0],
    [2, 6, 0],
    [1, 2, 0],
    [6, 3, 0],
    [6, 2, 0],
  ])
    assert.equal(lone(1, r, c), alone(100 + 3 * (7 - r) + bonus), `${r},${c}`);
});

test('a king is worth more in the middle, and less stuck in a corner', () => {
  assert.deepEqual(
    [
      [3, 3],
      [0, 3],
      [0, 7],
      [7, 0],
    ].map(([r, c]) => lone(2, r, c)),
    [168, 160, 152, 152].map(alone),
  );
  assert.equal(lone(-2, 3, 3), alone(-168));
});

test('even sides are worth nothing', () => assert.equal(core.worth(core.start()), 0));

test('being ahead is worth more when fewer pieces are left', () => {
  const lead = (men, kings) =>
    core.worth({ side: 1, b: [...Array(men).fill(-2), ...Array(kings).fill(2), ...Array(64 - men - kings).fill(0)] });
  const plain = (men, kings) => {
    let sum = 0;
    for (let i = 0; i < men + kings; i++)
      sum += (i < men ? -1 : 1) * (i === 7 ? 152 : 160 + ((i & 7) > 1 && (i & 7) < 6 && i > 15 ? 8 : 0));
    return sum;
  };
  assert.equal(lead(6, 8), plain(6, 8)); // fourteen left: nothing extra
  assert.equal(lead(6, 7), plain(6, 7) + Math.min(4, plain(6, 7) / 60));
  assert.equal(lead(5, 5), plain(5, 5) + 4 * Math.sign(plain(5, 5)) * Math.min(4, Math.abs(plain(5, 5)) / 60));
});
