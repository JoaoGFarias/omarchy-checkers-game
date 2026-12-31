// Teaches the checkers engine to judge positions, from games it plays against itself.
//   node scripts/train.mjs play <file> <seed> <seconds> [ms a move]    adds games to a file; run several with different seeds
//   node scripts/train.mjs learn <file>...                             fits src/mind.bin to all of them
// Each position is 32 squares, who moves, how the game ended for side 1 (-1, 0, 1) and what the search thought (two bytes).
import fs from 'node:fs';
import { checkersCore } from '../src/rules.js';
import { checkersMind, mindNumbers } from '../src/mind.js';

const core = checkersCore();
const [what, ...rest] = process.argv.slice(2);
const SIZE = 36;
const NUMBERS = new URL('../src/mind.bin', import.meta.url);
const SPREAD = 150;

if (what === 'play') {
  const [file, seed, seconds, ms = 12] = rest;
  const learned = fs.existsSync(NUMBERS) ? mindNumbers(fs.readFileSync(NUMBERS)) : null;
  const mind = checkersMind(core, learned);
  const until = Date.now() + seconds * 1000;
  let s = +seed * 7919 + 1;
  const pick = n => (s = (s * 48271) % 2147483647) % n;
  while (Date.now() < until) {
    let p = core.start();
    for (let k = 4 + pick(6); k--;) {
      const all = core.moves(p);
      if (!all.length) break;
      p = core.play(p, all[pick(all.length)]);
    }
    const kept = [];
    const seen = [];
    const times = new Map();
    let result = null;
    let dull = 0;
    while (result === null) {
      const all = core.moves(p);
      const id = core.key(p);
      times.set(id, (times.get(id) ?? 0) + 1);
      if (!all.length) result = -p.side;
      else if (times.get(id) > 2 || dull > 60) result = 0;
      else {
        const { move, score } = mind.think(p, { ms: +ms, seen });
        if (!move.caps.length && all.length > 1) {
          const row = Buffer.alloc(SIZE);
          for (let i = 0, k = 0; i < 64; i++) if (((i >> 3) ^ i) & 1) row.writeInt8(p.b[i], k++);
          row.writeInt8(p.side, 32);
          row.writeInt16LE(Math.max(-2000, Math.min(2000, score * p.side)), 34);
          kept.push(row);
        }
        dull = move.caps.length || Math.abs(p.b[move.from]) === 1 ? 0 : dull + 1;
        seen.push(id);
        p = core.play(p, move);
      }
    }
    for (const row of kept) row.writeInt8(result, 33);
    fs.appendFileSync(file, Buffer.concat(kept));
  }
}

if (what === 'learn') {
  const data = Buffer.concat(rest.map(f => fs.readFileSync(f)));
  const n = Math.floor(data.length / SIZE);
  const { SHAPES, EACH, KINGS, EXTRA, COUNT } = checkersMind(core, null);
  const w = new Float32Array(COUNT);
  const energy = new Float32Array(COUNT).fill(1e-3);
  w[EXTRA] = 100;
  w[EXTRA + 1] = 160;
  w[EXTRA + 2] = 2;
  w[EXTRA + 3] = 3;
  const on = new Int32Array(40);
  const size = new Float32Array(40);
  const squares = new Int8Array(32);
  const held = i => i % 20 === 0;
  // turned: the same position seen from the other side, which must be worth exactly the opposite.
  const read = (i, turned) => {
    const at = i * SIZE;
    const sign = turned ? -1 : 1;
    let k = 0;
    let men = 0;
    let crowned = 0;
    let all = 0;
    for (let s = 0; s < 32; s++) {
      const v = data.readInt8(at + (turned ? 31 - s : s)) * sign;
      squares[s] = v;
      if (v) all++;
      if (Math.abs(v) === 1) men += v;
      else if (v) {
        crowned += v / 2;
        on[k] = KINGS + (v > 0 ? s : 31 - s);
        size[k++] = v > 0 ? 1 : -1;
      }
    }
    SHAPES.forEach((shape, j) => {
      let c = 0;
      for (let q = 7; q >= 0; q--) {
        const v = squares[shape[q]];
        c = c * 3 + (v === 1 ? 1 : v === -1 ? 2 : 0);
      }
      on[k] = j * EACH + c;
      size[k++] = 1;
    });
    on[k] = EXTRA;
    size[k++] = men;
    on[k] = EXTRA + 1;
    size[k++] = crowned;
    on[k] = EXTRA + 2;
    size[k++] = (men + crowned) * (24 - all);
    on[k] = EXTRA + 3;
    size[k++] = data.readInt8(at + 32) * sign;
    const result = (data.readInt8(at + 33) * sign + 1) / 2;
    const thought = 1 / (1 + Math.exp((-data.readInt16LE(at + 34) * sign) / SPREAD));
    let v = 0;
    for (let j = 0; j < k; j++) v += w[on[j]] * size[j];
    return { k, guess: 1 / (1 + Math.exp(-v / SPREAD)), aim: 0.6 * result + 0.4 * thought };
  };
  const miss = () => {
    let sum = 0;
    let c = 0;
    for (let i = 0; i < n; i++)
      if (held(Math.floor(i / 1000))) {
        const { guess, aim } = read(i, false);
        sum += (guess - aim) ** 2;
        c++;
      }
    return (sum / c).toFixed(5);
  };
  console.log(n, 'positions; error on those held back', miss());
  let s = 1;
  const pick = m => (s = (s * 48271) % 2147483647) % m;
  for (let round = 0; round < 12; round++) {
    const rate = 6 * 0.75 ** round;
    for (let t = 0; t < n; t++) {
      const i = (pick(32768) * 65536 + pick(65536)) % n;
      if (held(Math.floor(i / 1000))) continue;
      const { k, guess, aim } = read(i, t & 1);
      const slope = guess - aim;
      for (let j = 0; j < k; j++) {
        const at = on[j];
        const g = slope * size[j] + (at < KINGS ? w[at] * 2e-5 : 0);
        energy[at] += g * g;
        w[at] -= (rate * g) / Math.sqrt(energy[at]);
      }
    }
    console.log(
      'round',
      round + 1,
      miss(),
      'man',
      w[EXTRA].toFixed(0),
      'king',
      w[EXTRA + 1].toFixed(0),
      'lead when few',
      w[EXTRA + 2].toFixed(2),
      'move',
      w[EXTRA + 3].toFixed(1),
    );
  }
  const out = Buffer.alloc(KINGS + 72);
  let clipped = 0;
  for (let i = 0; i < KINGS; i++) {
    const v = Math.round(w[i]);
    if (Math.abs(v) > 127) clipped++;
    out.writeInt8(Math.max(-127, Math.min(127, v)), i);
  }
  for (let i = 0; i < 36; i++) out.writeInt16LE(Math.round(w[KINGS + i] * 16), KINGS + 2 * i);
  fs.writeFileSync(NUMBERS, out);
  console.log('written; too large and cut:', clipped, 'in use:', w.slice(0, KINGS).filter(v => Math.abs(v) >= 0.5).length);
}
