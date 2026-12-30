// The rules of checkers and its computer player. No drawing in here, so all of it can be tested.
// build.mjs puts this file into index.html without the word `export`.

// Self-contained: the page also hands this function's own text to the thread the computer thinks in.
// A board is 64 numbers: 1 a man, 2 a king, negative for the other side. Side 1 starts at the
// bottom and moves first. A move is { from, path: squares landed on, caps: squares jumped }.
export function checkersCore(now = Date.now) {
  const UP = [[-1, -1], [-1, 1]], DOWN = [[1, -1], [1, 1]], ALL = [...UP, ...DOWN];
  const LEVELS = [{ depth: 2, ms: 300, noise: 45 }, { depth: 5, ms: 700, noise: 8 }, { depth: 40, ms: 1600, noise: 1 }];
  const on = (r, c) => r >= 0 && c >= 0 && r < 8 && c < 8;
  const isKing = piece => Math.abs(piece) === 2;
  const farRow = side => side === 1 ? 0 : 7;
  const ways = piece => isKing(piece) ? ALL : piece === 1 ? UP : DOWN;
  const key = p => p.b.join('') + p.side;

  function start() {
    const b = Array(64).fill(0);
    for (const i of b.keys()) if (((i >> 3) ^ i) & 1) b[i] = i < 24 ? -1 : i > 39 ? 1 : 0;
    return { side: 1, b };
  }

  // Every jump from square i, each followed until it can go no further. A man jumps only forward, so the far row always stops him.
  function jumpsFrom({ b, side }, i) {
    const found = [], piece = b[i];
    const hop = (at, path, caps) => {
      let more = false;
      for (const [dr, dc] of ways(piece)) {
        const r = (at >> 3) + dr + dr, c = (at & 7) + dc + dc, over = at + dr * 8 + dc, to = r * 8 + c;
        if (!on(r, c) || Math.sign(b[over]) !== -side || caps.includes(over) || (b[to] && to !== i)) continue;
        more = true;
        hop(to, [...path, to], [...caps, over]);
      }
      if (!more && caps.length) found.push({ from: i, path, caps });
    };
    hop(i, [], []);
    return found;
  }
  function stepsFrom({ b }, i) {
    return ways(b[i]).map(([dr, dc]) => [(i >> 3) + dr, (i & 7) + dc])
      .filter(([r, c]) => on(r, c) && !b[r * 8 + c])
      .map(([r, c]) => ({ from: i, path: [r * 8 + c], caps: [] }));
  }
  // Every legal move. If anything can jump, something must.
  function moves(p) {
    const mine = [...p.b.keys()].filter(i => Math.sign(p.b[i]) === p.side), jumps = mine.flatMap(i => jumpsFrom(p, i));
    return jumps.length ? jumps : mine.flatMap(i => stepsFrom(p, i));
  }
  function play({ b, side }, m) {
    const n = b.slice(), to = m.path.at(-1), piece = n[m.from];
    n[m.from] = 0;
    for (const c of m.caps) n[c] = 0;
    n[to] = to >> 3 === farRow(side) ? side + side : piece;
    return { b: n, side: -side };
  }

  // How good a position is for the side to move, in hundredths of a man.
  function worth({ b, side }) {
    let lead = 0, count = 0;
    b.forEach((piece, i) => {
      if (!piece) return;
      const s = Math.sign(piece) === side ? 1 : -1, r = i >> 3, c = i & 7, middle = c > 1 && c < 6 && r > 1 && r < 6;
      count++;
      if (isKing(piece)) lead += s * (160 + (middle ? 8 : 0) - (i === 7 || i === 56 ? 8 : 0));      // a king in a corner is stuck
      else { const along = piece === 1 ? 7 - r : r; lead += s * (100 + along * 3 + (along ? 0 : 9) + (middle ? 4 : 0)); }   // the back row guards against kings
    });
    return lead + Math.sign(lead) * Math.max(0, 14 - count) * Math.min(4, Math.abs(lead) / 60);      // ahead: trade down
  }

  // The computer's move. It looks one move deeper at a time until its depth or its time runs out.
  // seen: keys of positions already played, which it avoids repeating. seed: makes its slips repeatable.
  function think(p, level, seen, seed) {
    const { depth, ms, noise } = LEVELS[level], end = now() + ms;
    let s = seed, count = 0, late = false;
    const random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    function search(p, d, a, z, ply) {
      if (++count % 256 === 0 && now() > end) late = true;
      if (late) return 0;
      const list = moves(p);
      if (!list.length) return ply - 10000;
      if (d <= 0 && !list[0].caps.length) return worth(p);
      list.sort((x, y) => y.caps.length - x.caps.length);
      for (const m of list) { const v = -search(play(p, m), d - 1, -z, -a, ply + 1); if (v >= z) return v; a = Math.max(a, v); }
      return a;
    }
    let root = moves(p).map(m => ({ m, v: 0, bias: (random() - 0.5) * 2 * noise })), reached = 0;
    if (root.length < 2) return { move: root[0]?.m ?? null, depth: 0, score: 0, count };
    for (let d = 1; d <= depth; d++) {
      let a = -Infinity;
      const next = [];
      for (const { m, bias } of root) {
        const n = play(p, m), again = seen.includes(key(n));
        const v = (again ? -search(n, d - 1, -Infinity, Infinity, 1) * 0.2 : -search(n, d - 1, -Infinity, 2 * noise - a, 1)) + bias;
        next.push({ m, bias, v });
        a = Math.max(a, v);
      }
      if (late) break;
      root = next.sort((x, y) => y.v - x.v);
      reached = d;
      if (Math.round(a / 10000)) break;                    // won or lost for certain
    }
    return { move: root[0].m, depth: reached, score: Math.round(root[0].v), count };
  }
  return { start, moves, play, key, think, worth };
}

// A game is its list of moves; everything else follows from playing them through. turn is 0 for red, 1 for white.
export function checkersGame(core) {
  const sameMove = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function replay(list, meta) {
    const p = core.start(), n = { ...meta, list: [], p, seen: [core.key(p)], quiet: 0, turn: 0 };
    for (const m of list) advance(n, m);
    return n;
  }
  function advance(n, m) {
    n.quiet = m.caps.length || Math.abs(n.p.b[m.from]) === 1 ? 0 : n.quiet + 1;
    n.p = core.play(n.p, m);
    n.seen.push(core.key(n.p));
    n.list.push(m);
    n.turn = 1 - n.turn;
  }
  const meta = ({ two, level, me }) => ({ two: two ? 1 : 0, level: [0, 1, 2].includes(level) ? level : 1, me: me ? 1 : 0 });
  // A saved game, checked move by move, or null if it isn't one worth going back to.
  function restore(saved) {
    if (!Array.isArray(saved?.list) || !saved.list.length) return null;
    const n = replay([], meta(saved));
    for (const m of saved.list) { if (!core.moves(n.p).some(k => sameMove(k, m))) return null; advance(n, m); }
    return n;
  }
  // How the game has ended: { winner: 0, 1 or null for a draw, why }, or null while it goes on.
  function verdict(n) {
    if (!core.moves(n.p).length) return { winner: 1 - n.turn, why: n.p.b.some(v => Math.sign(v) === n.p.side) ? 'blocked' : 'gone' };
    if (n.seen.filter(k => k === n.seen.at(-1)).length > 2) return { winner: null, why: 'repeated' };
    return n.quiet > 79 ? { winner: null, why: 'quiet' } : null;
  }
  // How many moves are left after taking one back: against the computer, back to the player's own turn. -1 if there is nothing to take back.
  function undoTo(n) {
    const back = n.list.length - 1;
    return n.two || back % 2 === n.me ? back : back - 1 < 0 ? -1 : back - 1;
  }
  return { replay, advance, restore, verdict, undoTo, sameMove };
}
