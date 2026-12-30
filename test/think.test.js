import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkersCore } from '../src/rules.js';
import { position, ticking } from '../testlib/helpers.js';

const E = '........';
// Slow enough to finish every search here, but it does run out, so a search that has gone wrong ends too.
const patient = checkersCore(ticking(4));

test('with one move, or none, there is nothing to think about', () => {
  assert.deepEqual(patient.think(position(1, E, 'r.......'), 1, [], 1), { move: { from: 8, path: [1], caps: [] }, depth: 0, score: 0, count: 0 });
  assert.deepEqual(patient.think(position(1, 'w.......'), 1, [], 1), { move: null, depth: 0, score: 0, count: 0 });
});

test('it takes a win it can see, and stops looking once it is certain', () => {
  const r = patient.think(position(1, E, E, E, '...w....', '..r.r...', E, E, 'r.......'), 1, [], 3);
  assert.deepEqual([r.move.caps, r.depth], [[27], 1]);
  assert.ok(r.score > 9900);
});

test('it steps out of the way of a jump', () => {
  for (let seed = 1; seed < 9; seed++) {
    const p = position(1, E, E, '..w.....', E, '..r.....', E, '......r.', E), r = patient.think(p, 1, [], seed);
    assert.ok(![25, 27].includes(r.move.path[0]), `seed ${seed} walked into it`);
  }
});

test('it sees a win three moves off, and counts it as less than a win at once', () => {
  const r = checkersCore(ticking(4)).think(position(1, E, E, E, '....R...', E, '......w.', E, '......R.'), 2, [], 1);
  assert.equal(r.depth, 3);
  assert.ok(r.score > 9995 && r.score < 9999, `score ${r.score}`);
});

test('when it is ahead, a position already played counts for a fifth as much', () => {
  const p = position(1, E, E, '...R....', E, E, '.....R..', E, 'W.......'), all = patient.moves(p).map(m => patient.key(patient.play(p, m)));
  const once = patient.think(p, 1, [], 5), again = patient.think(p, 1, all, 5);
  assert.ok(Math.abs(again.score - once.score / 5) < 12, `${once.score} became ${again.score}`);
  assert.notDeepEqual(patient.think(p, 1, [patient.key(patient.play(p, once.move))], 5).move, once.move);
});

test('it stops when its time is up, and keeps the deepest look it finished', () => {
  const p = patient.start(), r = checkersCore(ticking(400)).think(p, 2, [], 1);
  assert.ok(r.count >= 256 * 4 && r.count < 256 * 6);
  assert.ok(r.depth > 1 && r.depth < 40);
});

test('its time is up only once the last moment has passed', () => {
  assert.ok(checkersCore(ticking(700)).think(patient.start(), 1, [], 1).count >= 512);
});

// Recorded games: every move, depth, score and number of positions searched, from fixed seeds. They
// pin the player down exactly, so any change to how it thinks shows up. Meant it? Run `npm run record`.
const file = new URL('./recorded.json', import.meta.url);
function games() {
  const out = [];
  for (const [level, seed, plies, tick] of [[0, 1, 60, 8], [1, 2, 7, 20], [2, 3, 3, 300]]) {
    const core = checkersCore(ticking(tick)), seen = [];
    let p = core.start(), line = `level ${level}:`;
    for (let n = 0; n < plies; n++) {
      const r = core.think(p, level, seen, seed * 100 + n);
      if (!r.move) break;
      line += ` ${r.move.from}-${r.move.path.join('-')}/${r.depth}/${r.score}/${r.count}`;
      p = core.play(p, r.move);
      seen.push(core.key(p));
    }
    out.push(line);
  }
  return out;
}
if (process.env.RECORD) fs.writeFileSync(file, JSON.stringify(games(), null, 1) + '\n');
test('the computer plays the recorded games move for move', () => assert.deepEqual(games(), JSON.parse(fs.readFileSync(file, 'utf8'))));
