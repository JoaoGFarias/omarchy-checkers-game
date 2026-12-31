// The rules of checkers and its computer player. No drawing in here, so all of it can be tested.
// build.mjs puts this file into index.html without the word `export`.

// Self-contained: the page also hands this function's own text to the thread the computer thinks in.
// A board is 64 numbers: 1 a man, 2 a king, negative for the other side. Side 1 starts at the
// bottom and moves first. A move is { from, path: squares landed on, caps: squares jumped }.
export function checkersCore(now = Date.now) {
  const UP = [
    [-1, -1],
    [-1, 1],
  ];
  const DOWN = [
    [1, -1],
    [1, 1],
  ];
  const ALL = [...UP, ...DOWN];
  const LEVELS = [
    { depth: 2, ms: 300, noise: 45 },
    { depth: 5, ms: 700, noise: 8 },
    { depth: 40, ms: 1600, noise: 1 },
  ];
  const onBoard = (r, c) => r >= 0 && c >= 0 && r < 8 && c < 8;
  const isKing = piece => Math.abs(piece) === 2;
  const farRow = side => (side === 1 ? 0 : 7);
  const ways = piece => (isKing(piece) ? ALL : piece === 1 ? UP : DOWN);
  const key = position => position.b.join('') + position.side;

  function start() {
    const b = Array(64).fill(0);
    for (const i of b.keys()) if (((i >> 3) ^ i) & 1) b[i] = i < 24 ? -1 : i > 39 ? 1 : 0;
    return { side: 1, b };
  }

  // Every jump from square i, each followed until it can go no further. A man jumps only forward, so the far row always stops him.
  function jumpsFrom({ b, side }, i) {
    const found = [];
    const piece = b[i];
    const hop = (at, path, caps) => {
      let more = false;
      for (const [dr, dc] of ways(piece)) {
        const r = (at >> 3) + dr + dr;
        const c = (at & 7) + dc + dc;
        const over = at + dr * 8 + dc;
        const to = r * 8 + c;
        if (!onBoard(r, c) || Math.sign(b[over]) !== -side || caps.includes(over) || (b[to] && to !== i)) continue;
        more = true;
        hop(to, [...path, to], [...caps, over]);
      }
      if (!more && caps.length) found.push({ from: i, path, caps });
    };
    hop(i, [], []);
    return found;
  }
  function stepsFrom({ b }, i) {
    return ways(b[i])
      .map(([dr, dc]) => [(i >> 3) + dr, (i & 7) + dc])
      .filter(([r, c]) => onBoard(r, c) && !b[r * 8 + c])
      .map(([r, c]) => ({ from: i, path: [r * 8 + c], caps: [] }));
  }
  // Every legal move. If anything can jump, something must.
  function moves(position) {
    const mine = [...position.b.keys()].filter(i => Math.sign(position.b[i]) === position.side);
    const jumps = mine.flatMap(i => jumpsFrom(position, i));
    return jumps.length ? jumps : mine.flatMap(i => stepsFrom(position, i));
  }
  function play({ b, side }, m) {
    const next = b.slice();
    const to = m.path.at(-1);
    const piece = next[m.from];
    next[m.from] = 0;
    for (const c of m.caps) next[c] = 0;
    next[to] = to >> 3 === farRow(side) ? side + side : piece;
    return { b: next, side: -side };
  }

  // How good a position is for the side to move, in hundredths of a man.
  function worth({ b, side }) {
    let lead = 0;
    let count = 0;
    b.forEach((piece, i) => {
      if (!piece) return;
      const s = Math.sign(piece) === side ? 1 : -1;
      const r = i >> 3;
      const c = i & 7;
      const middle = c > 1 && c < 6 && r > 1 && r < 6;
      count++;
      if (isKing(piece))
        lead += s * (160 + (middle ? 8 : 0) - (i === 7 || i === 56 ? 8 : 0)); // a king in a corner is stuck
      else {
        const along = piece === 1 ? 7 - r : r;
        lead += s * (100 + along * 3 + (along ? 0 : 9) + (middle ? 4 : 0));
      } // the back row guards against kings
    });
    return lead + Math.sign(lead) * Math.max(0, 14 - count) * Math.min(4, Math.abs(lead) / 60); // ahead: trade down
  }

  // A win is worth less the further off it is. Remembered, it is counted from the position itself, so it holds wherever that comes up again.
  const fromHere = (v, ply) => v + Math.round(v / 10000) * ply;

  // Looks ahead, remembering every position it has searched. It gives up once late(), if given, says so.
  function searcher(late) {
    // How deep a position was searched, its value, whether that is exact (0), at least (1) or at most (-1), and its best move.
    const known = new Map();
    const liked = Array(4096).fill(0);
    const code = m => (m.from << 6) | m.path.at(-1);
    return function search(position, ahead, alpha, beta, ply) {
      if (late?.()) return 0;
      const list = moves(position);
      if (!list.length) return ply - 10000;
      if (ahead <= 0 && !list[0].caps.length) return worth(position);
      const id = key(position);
      const was = known.get(id);
      const v = was && fromHere(was.v, -ply);
      if (was?.d >= ahead && [v <= alpha, true, v >= beta][was.kind + 1]) return v;
      const rank = m => (code(m) === was?.best ? Infinity : m.caps.length * 1e9 + liked[code(m)]);
      list.sort((x, y) => rank(y) - rank(x));
      let top = -Infinity;
      let best;
      for (const m of list) {
        const v = -search(play(position, m), ahead - 1, -beta, -Math.max(alpha, top), ply + 1);
        if (v > top) {
          top = v;
          best = code(m);
        }
        if (top >= beta) {
          liked[best] += ahead * ahead;
          break;
        }
      }
      known.set(id, { d: ahead, v: fromHere(top, ply), kind: top >= beta ? 1 : top <= alpha ? -1 : 0, best });
      return top;
    };
  }

  const look = (position, depth) => searcher()(position, depth, -Infinity, Infinity, 0);

  // The computer's move. It looks one move deeper at a time until its depth or its time runs out.
  // seen: keys of positions already played, which it avoids repeating. seed: makes its slips repeatable.
  function think(position, level, seen, seed) {
    const { depth, ms, noise } = LEVELS[level];
    const end = now() + ms;
    let dice = seed;
    let count = 0;
    let late = false;
    const random = () => {
      dice = (Math.imul(dice, 1664525) + 1013904223) >>> 0;
      return dice / 4294967296;
    };
    const search = searcher(() => {
      if (++count % 256 === 0 && now() > end) late = true;
      return late;
    });
    let root = moves(position).map(m => ({ m, v: 0, bias: (random() - 0.5) * 2 * noise }));
    let reached = 0;
    if (root.length < 2) return { move: root[0]?.m ?? null, depth: 0, score: 0, count };
    for (let d = 1; d <= depth; d++) {
      let a = -Infinity;
      const next = [];
      for (const { m, bias } of root) {
        const n = play(position, m);
        const again = seen.includes(key(n));
        const v = (again ? -search(n, d - 1, -Infinity, Infinity, 1) * 0.2 : -search(n, d - 1, -Infinity, 2 * noise - a, 1)) + bias;
        next.push({ m, bias, v });
        a = Math.max(a, v);
      }
      if (late) break;
      root = next.sort((x, y) => y.v - x.v);
      reached = d;
      if (Math.round(a / 10000)) break; // won or lost for certain
    }
    return { move: root[0].m, depth: reached, score: Math.round(root[0].v), count };
  }

  // Three opening moves drawn by lot that leave the game even. pick(n): a number below n.
  function lots(pick) {
    for (;;) {
      const list = [];
      let position = start();
      for (let k = 0; k < 3; k++) {
        const all = moves(position);
        const m = all[pick(all.length)];
        list.push(m);
        position = play(position, m);
      }
      if (Math.abs(look(position, 6)) <= 20) return list;
    }
  }

  // The moves that cost a player most, worst first: [{ n, move, better, cost }], where cost is the share of the
  // winning chances thrown away. who: 0 for the side that moved first. lot: opening moves nobody chose.
  function review(list, who, lot) {
    const search = searcher();
    const chance = v => v / (Math.abs(v) + 250);
    const found = [];
    let p = start();
    list.forEach((move, n) => {
      if (n % 2 === who && n >= lot) {
        const rated = moves(p)
          .map(m => ({ m, v: chance(-search(play(p, m), 5, -Infinity, Infinity, 1)) }))
          .sort((x, y) => y.v - x.v);
        const mine = rated.find(({ m }) => m.from === move.from && String(m.path) === String(move.path));
        const cost = (rated[0].v - mine.v) / 2;
        if (Math.round(cost * 100) >= 7) found.push({ n, move, better: rated[0].m, cost });
      }
      p = play(p, move);
    });
    return found.sort((x, y) => y.cost - x.cost).slice(0, 3);
  }
  return { start, moves, play, key, think, look, fromHere, worth, lots, review };
}

// A game is its list of moves; everything else follows from playing them through. turn is 0 for red, 1 for white.
export function checkersGame(core) {
  const sameMove = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function replay(list, meta) {
    const p = core.start();
    const game = { ...meta, list: [], p, seen: [core.key(p)], quiet: 0, turn: 0 };
    for (const m of list) advance(game, m);
    return game;
  }
  function advance(game, m) {
    game.quiet = m.caps.length || Math.abs(game.p.b[m.from]) === 1 ? 0 : game.quiet + 1;
    game.p = core.play(game.p, m);
    game.seen.push(core.key(game.p));
    game.list.push(m);
    game.turn = 1 - game.turn;
  }
  // lot: how many of the first moves were drawn by lot, and so can't be taken back.
  const meta = ({ two, level, me, lot }) => ({
    two: two ? 1 : 0,
    level: [0, 1, 2, 3].includes(level) ? level : 1,
    me: me ? 1 : 0,
    lot: lot ? 3 : 0,
  });
  // A saved game, checked move by move, or null if it isn't one worth going back to.
  function restore(saved) {
    if (!Array.isArray(saved?.list) || !saved.list.length) return null;
    const game = replay([], meta(saved));
    for (const m of saved.list) {
      if (!core.moves(game.p).some(k => sameMove(k, m))) return null;
      advance(game, m);
    }
    return game;
  }
  // How the game has ended: { winner: 0, 1 or null for a draw, why }, or null while it goes on.
  function verdict(game) {
    if (!core.moves(game.p).length)
      return { winner: 1 - game.turn, why: game.p.b.some(v => Math.sign(v) === game.p.side) ? 'blocked' : 'gone' };
    if (game.seen.filter(k => k === game.seen.at(-1)).length > 2) return { winner: null, why: 'repeated' };
    return game.quiet > 79 ? { winner: null, why: 'quiet' } : null;
  }
  // How many moves are left after taking one back: against the computer, back to the player's own turn. -1 if there is nothing to take back.
  function undoTo(game) {
    const last = game.list.length - 1;
    const to = game.two || last % 2 === game.me ? last : last - 1;
    return to < game.lot ? -1 : to;
  }
  return { replay, advance, restore, verdict, undoTo, sameMove };
}
