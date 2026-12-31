import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkersCore } from '../src/rules.js';
import { position, ticking } from '../testlib/helpers.js';

const E = '........';
// Slow enough to finish every search here, but it does run out, so a search that has gone wrong ends too.
const patient = checkersCore(ticking(4));

test('with one move, or none, there is nothing to think about', () => {
  assert.deepEqual(patient.think(position(1, E, 'r.......'), 1, [], 1), {
    move: { from: 8, path: [1], caps: [] },
    depth: 0,
    score: 0,
    count: 0,
  });
  assert.deepEqual(patient.think(position(1, 'w.......'), 1, [], 1), { move: null, depth: 0, score: 0, count: 0 });
});

test('it takes a win it can see, and stops looking once it is certain', () => {
  const r = patient.think(position(1, E, E, E, '...w....', '..r.r...', E, E, 'r.......'), 1, [], 3);
  assert.deepEqual([r.move.caps, r.depth], [[27], 1]);
  assert.ok(r.score > 9900);
});

test('it steps out of the way of a jump', () => {
  for (let seed = 1; seed < 9; seed++) {
    const p = position(1, E, E, '..w.....', E, '..r.....', E, '......r.', E);
    const r = patient.think(p, 1, [], seed);
    assert.ok(![25, 27].includes(r.move.path[0]), `seed ${seed} walked into it`);
  }
});

test('it sees a win three moves off, and counts it as less than a win at once', () => {
  const r = checkersCore(ticking(4)).think(position(1, E, E, E, '....R...', E, '......w.', E, '......R.'), 2, [], 1);
  assert.equal(r.depth, 3);
  assert.ok(r.score > 9995 && r.score < 9999, `score ${r.score}`);
});

test('when it is ahead, a position already played counts for a fifth as much', () => {
  const p = position(1, E, E, '...R....', E, E, '.....R..', E, 'W.......');
  const all = patient.moves(p).map(m => patient.key(patient.play(p, m)));
  const once = patient.think(p, 1, [], 5);
  const again = patient.think(p, 1, all, 5);
  assert.ok(Math.abs(again.score - once.score / 5) < 12, `${once.score} became ${again.score}`);
  assert.notDeepEqual(patient.think(p, 1, [patient.key(patient.play(p, once.move))], 5).move, once.move);
});

test('a position it has been in keeps a fifth of exactly what it is worth', () => {
  for (const [score, ...rows] of [
    [5, E, '....R...', E, 'W.......', '...R....', E, '.W......', E],
    [38, E, E, '.....W.R', E, '.....R..', '......R.', E, '......W.'],
  ]) {
    const p = position(1, ...rows);
    const all = patient.moves(p).map(m => patient.key(patient.play(p, m)));
    assert.equal(patient.think(p, 1, all, 1).score, score);
  }
});

test('a win is counted from where it is, however the search came there', () => {
  // The same search without a memory, a window or an order, to hold the quick one against.
  const plain = (p, d, ply) => {
    const list = patient.moves(p);
    return !list.length
      ? ply - 10000
      : d <= 0 && !list[0].caps.length
        ? patient.worth(p)
        : Math.max(...list.map(m => -plain(patient.play(p, m), d - 1, ply + 1)));
  };
  for (const [depth, ...rows] of [
    [7, E, E, E, '.R......', E, '...R.R..', '......W.'],
    [6, '.....W..', E, '...R....', 'r.......', '...R....'],
    [6, '...R....', E, '.....r..', '..R.....', E, 'W.......'],
    [6, '.......W', E, '...R....', E, E, E, '.....R..'],
    [7, E, E, E, '....R...', E, '......w.', E, '......R.'],
  ]) {
    const p = position(1, ...rows);
    const exact = plain(p, depth, 0);
    assert.ok(exact > 9900, 'there is a win to see');
    assert.equal(patient.look(p, depth), exact);
  }
});

test('it stops when its time is up, and keeps the deepest look it finished', () => {
  const p = patient.start();
  const r = checkersCore(ticking(400)).think(p, 2, [], 1);
  assert.ok(r.count >= 256 * 4 && r.count < 256 * 6);
  assert.ok(r.depth > 1 && r.depth < 40);
});

test('its time is up only once the last moment has passed', () => {
  assert.ok(checkersCore(ticking(700)).think(patient.start(), 1, [], 1).count >= 512);
});

test('the drawn opening is three legal moves that leave the game even', () => {
  let s = 3;
  const pick = n => (s = (s * 48271) % 2147483647) % n;
  const drawn = Array.from({ length: 12 }, () => patient.lots(pick));
  for (const list of drawn) {
    let p = patient.start();
    assert.equal(list.length, 3);
    for (const m of list) {
      assert.ok(patient.moves(p).some(k => JSON.stringify(k) === JSON.stringify(m)));
      p = patient.play(p, m);
    }
  }
  assert.ok(new Set(drawn.map(d => JSON.stringify(d))).size > 6);
});

test('an opening that favours one side is drawn again', () => {
  const pickFrom = given => () => {
    assert.ok(given.length, 'asked for more than there was');
    return given.shift();
  };
  const second = [4, 2, 3];
  const given = [5, 6, 0, ...second];
  assert.deepEqual(patient.lots(pickFrom(given)), patient.lots(pickFrom([...second])));
  assert.equal(given.length, 0);
  assert.equal(patient.lots(pickFrom([1, 1, 2])).length, 3, 'a fifth of a man is still even');
});

test('the review finds the three moves that threw most away, worst first, and says what was better', () => {
  // Fourteen careless moves: red threw something away four times, white twice.
  let s = 10;
  let p = patient.start();
  const list = Array.from({ length: 14 }, () => {
    const all = patient.moves(p);
    s = (s * 48271) % 2147483647;
    const m = all[s % all.length];
    p = patient.play(p, m);
    return m;
  });
  const told = (who, lot = 0) =>
    patient.review(list, who, lot).map(f => {
      assert.equal(f.move, list[f.n]);
      return `${f.n}: ${f.better.from}-${f.better.path} saves ${f.cost.toFixed(3)}`;
    });
  assert.deepEqual(told(0), ['2: 53-44 saves 0.155', '10: 53-44 saves 0.133', '4: 51-44 saves 0.120']);
  assert.deepEqual(told(1), ['3: 19-28 saves 0.190', '7: 8-17 saves 0.153']);
  assert.deepEqual(told(1, 3), told(1), 'only moves before the third were drawn by lot');
  assert.deepEqual(told(0, 3), ['10: 53-44 saves 0.133', '4: 51-44 saves 0.120', '12: 53-44 saves 0.073']);
});

test('a slip that throws away seven hundredths is still told', () => {
  let s = 16;
  let p = patient.start();
  const list = Array.from({ length: 10 }, () => {
    const all = patient.moves(p);
    s = (s * 48271) % 2147483647;
    const m = all[s % all.length];
    p = patient.play(p, m);
    return m;
  });
  assert.deepEqual(
    patient.review(list, 1, 0).map(f => f.cost.toFixed(4)),
    ['0.1631', '0.0701'],
  );
});

// Recorded games: every move, depth, score and number of positions searched, from fixed seeds. They
// pin the player down exactly, so any change to how it thinks shows up. Meant it? Run `npm run record`.
const file = new URL('./recorded.json', import.meta.url);
function games() {
  const out = [];
  for (const [level, seed, plies, tick] of [
    [0, 1, 60, 8],
    [1, 2, 7, 20],
    [2, 3, 3, 300],
  ]) {
    const core = checkersCore(ticking(tick));
    const seen = [];
    let p = core.start();
    let line = `level ${level}:`;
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

test('a remembered win is counted from its own position, and any other value stays', () => {
  const { fromHere } = checkersCore();
  assert.deepEqual(
    [
      [9990, 5],
      [9990, -5],
      [-9990, 5],
      [-9990, -5],
      [300, 5],
    ].map(([v, ply]) => fromHere(v, ply)),
    [9995, 9985, -9995, -9985, 300],
  );
});
