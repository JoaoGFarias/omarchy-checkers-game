// The Master player: its fast board must agree with the plain rules, and its search with a plain search.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkersCore } from '../src/rules.js';
import fs from 'node:fs';
import { checkersMind, mindNumbers } from '../src/mind.js';

const core = checkersCore();
const mind = checkersMind(core, null);
let s = 7;
const pick = n => (s = (s * 48271) % 2147483647) % n;
const board = (side, pieces) => {
  const b = Array(64).fill(0);
  for (const [i, v] of Object.entries(pieces)) b[i] = v;
  return { side, b };
};

const wander = steps => {
  let p = core.start();
  while (steps--) {
    const all = core.moves(p);
    if (!all.length) break;
    p = core.play(p, all[pick(all.length)]);
  }
  return p;
};

const same = (a, b) => assert.deepEqual(a, b);

test('it chooses only legal moves, all through a game', () => {
  let p = core.start();
  const seen = [];
  for (let k = 0; k < 60 && core.moves(p).length; k++) {
    const { move } = mind.think(p, { ms: 1e6, deepest: 3, seen });
    assert.ok(core.moves(p).some(m => JSON.stringify(m) === JSON.stringify(move)));
    seen.push(core.key(p));
    p = core.play(p, move);
  }
});

test('one move deep, it values every move as the plain rules do', () => {
  const plain = p => {
    const all = core.moves(p);
    if (!all.length) return -10000;
    return all[0].caps.length ? Math.max(...all.map(m => -plain(core.play(p, m)))) : mind.worth(p);
  };
  for (let k = 0; k < 150; k++) {
    const p = wander(pick(60));
    const all = core.moves(p);
    if (all.length < 2) continue;
    const { rated } = mind.rate(p, { ms: 1e6, deepest: 1, seen: [], exact: true });
    assert.equal(rated.length, all.length);
    for (const { m, v } of rated) {
      const want = -plain(core.play(p, m));
      if (Math.abs(want) < 9000) assert.equal(v, want, core.key(p));
      else assert.equal(Math.sign(v), Math.sign(want));
    }
  }
});

test('a position is worth the opposite to the other side', () => {
  for (let k = 0; k < 40; k++) {
    const p = wander(pick(60));
    assert.equal(mind.worth(p) + mind.worth({ ...p, side: -p.side }), 0);
  }
});

test('it takes the longer jump when that wins more', () => {
  const p = board(1, { 42: 1, 35: -1, 21: -1, 33: -1, 1: -1 });
  const { move } = mind.think(p, { ms: 1e6, deepest: 4, seen: [] });
  same(move.caps, [35, 21]);
});

test('before it learned anything, a man counts a hundred, a king 160, and a lead more as the board empties', () => {
  same(
    [{ 28: 1 }, { 28: 2 }, { 28: 1, 1: 1, 62: -1 }, { 28: 2, 1: -1, 3: -1 }, { 28: 2, 62: 2, 1: -1 }].map(b => mind.worth(board(1, b))),
    [146, 206, 142, -82, 262],
  );
});

test('it sees a win and says how sure it is', () => {
  const p = board(1, { 28: 1, 21: -1 });
  const { move, score, depth } = mind.think(p, { ms: 1e6, seen: [] });
  same(move.caps, [21]);
  assert.ok(score > 9800, `${score}`);
  assert.ok(depth <= 2);
});

test('with nothing to move it says so', () =>
  same(mind.think(board(1, { 8: -1 }), { ms: 10, seen: [] }), { move: null, score: 0, depth: 0, count: 0 }));
test('it stops when its time is up, and keeps the last whole look', () => {
  let t = 0;
  const hurried = checkersMind(core, null, () => t++);
  const { move, depth } = hurried.think(core.start(), { ms: 20, seen: [] });
  assert.ok(move && depth > 2 && depth < 30, `${depth}`);
});

test('it turns away from a position it has been in', () => {
  const p = board(1, { 28: 2, 1: -2, 46: 1, 62: 1 });
  const first = mind.think(p, { ms: 1e6, deepest: 3, seen: [] }).move;
  const second = mind.think(p, { ms: 1e6, deepest: 3, seen: [core.key(core.play(p, first))] }).move;
  assert.notDeepEqual(first, second);
});

test('what it has learned counts for both sides alike, kings and all', () => {
  const learned = new Float32Array(mind.COUNT).fill(0);
  learned[mind.EXTRA] = 100;
  learned[mind.EXTRA + 1] = 150;
  for (let q = 0; q < 32; q++) learned[mind.KINGS + q] = q;
  const wise = checkersMind(core, learned);
  const one = { 28: 2, 1: -1 };
  const turned = { 35: -2, 62: 1 };
  assert.equal(wise.worth(board(1, { 28: 2 })), 150 + 14);
  assert.equal(wise.worth(board(1, one)), wise.worth(board(-1, turned)));
  const p = board(1, { 28: 2, 10: -2, 1: -1, 46: 1 });
  const before = wise.worth(p);
  wise.think(p, { ms: 1e6, deepest: 5, seen: [] });
  assert.equal(wise.worth(p), before);
});

test('for learning, it tells what a position is made of', () => {
  const { on, b, left } = mind.parts(core.start());
  mind.parts(board(1, { 28: 1 }));
  same(
    [on.length, on.every((v, n) => v >= n * mind.EACH && v < (n + 1) * mind.EACH), [...b].filter(v => v === 1).length, [...left]],
    [mind.SHAPES.length, true, 12, [0, 12, 0, 12, 0]],
  );
});

test('it unpacks what it learned: a byte for each shape, then sixteenths', () => {
  const bytes = new Uint8Array(3 + 16 * 6561 + 72);
  const view = new DataView(bytes.buffer, 3);
  view.setInt8(0, -5);
  view.setInt8(16 * 6561 - 1, 7);
  view.setInt16(16 * 6561, 1616, true);
  view.setInt16(16 * 6561 + 70, -8, true);
  const out = mindNumbers(bytes.subarray(3));
  same([out.length, out[0], out[1], out[16 * 6561 - 1], out[16 * 6561], out.at(-1)], [mind.COUNT, -5, 0, 7, 101, -0.5]);
});

// Recorded: with the numbers it ships with, what it plays, how it values that, and how many positions it looked at,
// so that a change that only makes it slower is noticed too.
const file = new URL('./mind.json', import.meta.url);
const numbers = mindNumbers(fs.readFileSync(new URL('../src/mind.bin', import.meta.url)));
function recorded() {
  s = 11;
  const wise = checkersMind(core, numbers);
  const out = [];
  for (let k = 0; k < 24; k++) {
    const p = wander(4 + k * 3);
    const { move, score, depth, count } = wise.think(p, { ms: 1e9, deepest: 4 + (k % 4), seen: [], ...(k % 6 === 5 ? { luck: 0.7 } : {}) });
    out.push(
      [core.key(p), move && `${move.from}>${move.path}${move.caps.length ? ` x${move.caps}` : ''}`, +score.toFixed(2), depth, count].join(
        ' | ',
      ),
    );
  }
  // Out of time in the middle of a thought, again and again: what it had half worked out must not confuse it later.
  let t = 0;
  const hurried = checkersMind(core, numbers, () => t++);
  s = 5;
  for (let k = 0; k < 6; k++) {
    const p = wander(8 + k * 4);
    const a = hurried.think(p, { ms: 3 + k * 2, deepest: 60, seen: [] });
    const b = hurried.think(p, { ms: 1e9, deepest: 6, seen: [] });
    out.push([a, b].map(({ move, score, depth, count }) => `${move.from}>${move.path} ${score.toFixed(2)} ${depth} ${count}`).join(' | '));
  }
  for (const [side, pieces] of [
    [1, { 28: 2, 1: -2 }],
    [-1, { 28: 2, 1: -2, 62: 2 }],
    [1, { 8: 2, 55: -2, 14: -1, 49: 1 }],
    [-1, { 33: -2, 35: -2, 7: 2 }],
  ]) {
    const { move, score, depth, count } = checkersMind(core, numbers).think(board(side, pieces), { ms: 1e9, deepest: 9, seen: [] });
    out.push([JSON.stringify(pieces), `${move.from}>${move.path}`, +score.toFixed(2), depth, count].join(' | '));
  }
  return out;
}

if (process.env.RECORD) fs.writeFileSync(file, JSON.stringify(recorded(), null, 1) + '\n');
test('it plays the recorded positions as it did', () => same(recorded(), JSON.parse(fs.readFileSync(file, 'utf8'))));
test('given luck, it picks among the moves that are nearly the best, and only those', () => {
  const p = core.start();
  const wise = () => checkersMind(core, numbers);
  const all = wise().rate(p, { ms: 1e6, deepest: 5, seen: [], exact: true }).rated;
  const good = all.filter(r => r.v > all[0].v - 4);
  const got = [0, 0.3, 0.6, 0.999].map(luck => wise().think(p, { ms: 1e6, deepest: 5, seen: [], luck }));
  assert.ok(good.length > 1 && good.length < all.length, `${good.length} of ${all.length}`);
  same(got[0].move, good[0].m);
  same(got[3].move, good.at(-1).m);
  same(got[3].score, good.at(-1).v);
  assert.ok(good.some(r => JSON.stringify(r.m) === JSON.stringify(wise().think(p, { ms: 1e6, deepest: 5, seen: [] }).move)));
  same(wise().think(board(1, { 8: -1 }), { ms: 10, seen: [], luck: 0.5 }).move, null);
});
