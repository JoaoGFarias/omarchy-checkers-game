// The strongest checkers player: a fast search over the 32 dark squares, and a judgement of positions learned from
// games it played against itself. Self-contained, like checkersCore: its text is also handed to the thread it thinks in.
// learned: the numbers train.mjs found, or null to judge by the pieces alone.
export function checkersMind(core, learned, now = Date.now) {
  // Squares count from 0 at the top left. NEXT[s * 4 + way] is the square beside s, or -1: ways 0 and 1 lead up, 2 and 3 down.
  const NEXT = new Int8Array(128).fill(-1);
  const full = s => (s >> 2) * 8 + (s & 3) * 2 + ((s >> 2) & 1 ? 0 : 1);
  const small = i => i >> 1;
  const SQUARES = Array.from({ length: 32 }, (_, s) => s);
  for (const s of SQUARES)
    [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ].forEach(([dr, dc], way) => {
      const r = (s >> 2) + dr;
      const c = (full(s) & 7) + dc;
      if (r < 8 && c >= 0 && c < 8) NEXT[s * 4 + way] = small(r * 8 + c);
    }); // above the board it comes out below 0 too

  // Shapes: eight squares each, four rows of two or two rows of four. A shape's number says which of its squares hold men, in threes.
  const SHAPES = [];
  const IN = Array.from({ length: 32 }, () => []);
  for (const r of [0, 2, 4]) for (const c of [0, 1, 2]) SHAPES.push([0, 1, 2, 3].flatMap(k => [(r + k) * 4 + c, (r + k) * 4 + c + 1]));
  for (let r = 0; r < 7; r++) SHAPES.push([0, 1, 2, 3, 4, 5, 6, 7].map(k => r * 4 + k));
  SHAPES.forEach((shape, n) => shape.forEach((s, k) => IN[s].push([n, 3 ** k])));
  const EACH = 6561;
  const KINGS = SHAPES.length * EACH;
  const EXTRA = KINGS + 32;
  const COUNT = EXTRA + 4;
  const seenIn = IN.map(list => Int32Array.from(list.flat()));

  const board = new Int8Array(32);
  const shape = new Int32Array(SHAPES.length);
  const left = new Int32Array(5); // left[2 + piece]: how many there are
  let hashA = 0;
  let hashB = 0;
  let kings = 0;
  let r_ = 0x2545f491;
  const rnd = () => {
    r_ ^= r_ << 13;
    r_ ^= r_ >>> 17;
    r_ ^= r_ << 5;
    return r_ | 0;
  };
  const CODE_A = Int32Array.from({ length: 32 * 5 }, rnd);
  const CODE_B = Int32Array.from({ length: 32 * 5 }, rnd);
  const TURN = rnd();
  function set(square, piece) {
    const was = board[square];
    const digit = (piece === 1 ? 1 : piece === -1 ? 2 : 0) - (was === 1 ? 1 : was === -1 ? 2 : 0);
    // Stryker disable ConditionalExpression: adding nothing only takes longer
    if (digit) {
      const list = seenIn[square];
      for (let k = list.length; k;) {
        k -= 2;
        shape[list[k]] += digit * list[k + 1];
      }
    }
    // Stryker restore ConditionalExpression
    if (was) {
      hashA ^= CODE_A[square * 5 + was + 2];
      hashB ^= CODE_B[square * 5 + was + 2];
      left[was + 2]--;
    }
    if (piece) {
      hashA ^= CODE_A[square * 5 + piece + 2];
      hashB ^= CODE_B[square * 5 + piece + 2];
      left[piece + 2]++;
    }
    if (learned) {
      if (was === 2) kings -= learned[KINGS + square];
      else if (was === -2) kings += learned[KINGS + 31 - square];
      if (piece === 2) kings += learned[KINGS + square];
      else if (piece === -2) kings -= learned[KINGS + 31 - square];
    }
    board[square] = piece;
  }
  function load({ b: from }) {
    for (const s of SQUARES) set(s, from[full(s)]);
  }

  // How good the position is for `side`, in hundredths of a man.
  function worth(side) {
    const men = left[3] - left[1];
    const crowned = left[4] - left[0];
    const all = left[0] + left[1] + left[3] + left[4];
    let v = 0;
    if (learned) {
      for (let n = SHAPES.length; n--;) v += learned[n * EACH + shape[n]];
      v +=
        kings +
        learned[EXTRA] * men +
        learned[EXTRA + 1] * crowned +
        (men + crowned) * (24 - all) * learned[EXTRA + 2] +
        side * learned[EXTRA + 3];
    } else v = men * 100 + crowned * 160 + (men + crowned) * (24 - all) * 2;
    return side === 1 ? v : -v;
  }

  // Moves are kept as from, to and a mask of the squares jumped, in lists that all share these arrays.
  const FROM = new Int8Array(6000);
  const TO = new Int8Array(6000);
  const CAPS = new Int32Array(6000);
  const RANK = new Int32Array(6000);
  let end = 0;
  function hop(from, at, piece, caps) {
    let more = false;
    for (let way = piece === -1 ? 2 : 0, stop = piece === 1 ? 2 : 4; way < stop; way++) {
      const over = NEXT[at * 4 + way];
      // Stryker disable EqualityOperator,ArithmeticOperator: nobody can jump over square 0, in a corner; and only the sign counts
      if (over < 0 || board[over] * piece >= 0 || (caps >>> over) & 1) continue;
      // Stryker restore EqualityOperator,ArithmeticOperator
      const to = NEXT[over * 4 + way];
      if (to < 0 || (board[to] && to !== from)) continue;
      more = true;
      hop(from, to, piece, caps | (1 << over));
    }
    if (!more && caps) {
      FROM[end] = from;
      TO[end] = at;
      CAPS[end++] = caps;
    }
  }
  // Writes the legal moves from `end` on. True if they are jumps.
  function list(side) {
    const start = end;
    // Stryker disable EqualityOperator,ArithmeticOperator: there is nothing on an empty square or past the last, and only the sign counts
    for (let s = 0; s < 32; s++) if (board[s] * side > 0) hop(s, s, board[s], 0);
    // Stryker restore EqualityOperator,ArithmeticOperator
    if (end > start) return true;
    // Stryker disable EqualityOperator: there is nothing past the last square
    for (let s = 0; s < 32; s++) {
      // Stryker restore EqualityOperator
      const piece = board[s];
      // Stryker disable ArithmeticOperator: only the sign counts
      if (piece * side <= 0) continue;
      // Stryker restore ArithmeticOperator
      for (let way = piece === -1 ? 2 : 0, stop = piece === 1 ? 2 : 4; way < stop; way++) {
        const to = NEXT[s * 4 + way];
        if (to >= 0 && !board[to]) {
          FROM[end] = s;
          TO[end] = to;
          CAPS[end++] = 0;
        }
      }
    }
    return false;
  }

  // What has been found out about positions: a second hash to tell them apart, the value, the depth, the kind and the best move.
  const SLOTS = 1 << 19;
  const lock = new Int32Array(SLOTS);
  const value = new Int16Array(SLOTS);
  const depth = new Int8Array(SLOTS);
  const kind = new Int8Array(SLOTS);
  const bestMove = new Int16Array(SLOTS);
  const liked = new Int32Array(1024);
  const path = new Int32Array(400);
  const WIN = 10000;
  const lost = new Int8Array(6000);
  let count;
  let stop;
  let late;

  function turn(i, side) {
    // makes move i; back() takes it back
    const piece = board[FROM[i]];
    const to = TO[i];
    lost[i] = piece;
    set(FROM[i], 0);
    for (let caps = CAPS[i]; caps; caps &= caps - 1) {
      const s = 31 - Math.clz32(caps & -caps);
      taken[takenEnd++] = board[s];
      set(s, 0);
    }
    set(to, to >> 2 === (side === 1 ? 0 : 7) ? side * 2 : piece);
  }
  const taken = new Int8Array(400);
  let takenEnd = 0;
  function back(i) {
    set(TO[i], 0);
    let n = 0;
    for (let caps = CAPS[i]; caps; caps &= caps - 1) n++;
    takenEnd -= n;
    for (let caps = CAPS[i], k = takenEnd; caps; caps &= caps - 1) set(31 - Math.clz32(caps & -caps), taken[k++]);
    set(FROM[i], lost[i]);
  }

  // The value for `side` of looking d moves ahead, as far as it lies between a and z. Jumps are always followed to the end.
  function search(side, ahead, alpha, beta, ply) {
    // Stryker disable EqualityOperator: a moment sooner or later is all the same
    if ((++count & 1023) === 0 && now() > stop) late = true;
    // Stryker restore EqualityOperator
    if (late) return 0;
    const start = end;
    const jumps = list(side);
    const size = end - start;
    if (!size) return ply - WIN;
    if (ahead <= 0 && !jumps) {
      end = start;
      return worth(side);
    }
    const here = hashA ^ (side === 1 ? 0 : TURN);
    // Stryker disable ConditionalExpression: after a jump no position comes back, so looking for one only takes longer
    if (!jumps)
      for (let k = ply - 4; k >= 0; k -= 2)
        if (path[k] === here) {
          end = start;
          return 0;
        } // it has been here before: nobody is getting anywhere
    // Stryker restore ConditionalExpression
    path[ply] = here;
    const slot = here >>> 13;
    const known = lock[slot] === hashB;
    if (known && depth[slot] >= ahead) {
      // Stryker disable EqualityOperator: no position is worth exactly that
      const v = value[slot] > WIN - 200 ? value[slot] - ply : value[slot] < 200 - WIN ? value[slot] + ply : value[slot];
      // Stryker restore EqualityOperator
      if (kind[slot] === 0 || (kind[slot] === 1 ? v >= beta : v <= alpha)) {
        end = start;
        return v;
      }
    }
    // Stryker disable EqualityOperator: the rank of a move past the last is never read
    for (let i = start; i < end; i++) {
      const code = (FROM[i] << 5) | TO[i];
      RANK[i] = known && code === bestMove[slot] ? 1e9 : liked[code];
    }
    // Stryker restore EqualityOperator
    let top = -Infinity;
    let best;
    const low = alpha;
    const next = jumps && size === 1 ? ahead : ahead - 1;
    const last = end; // a forced jump costs no depth
    for (let nth = 0; nth < size; nth++) {
      let i = start + nth;
      for (let j = i + 1; j < last; j++) if (RANK[j] > RANK[i]) i = j;
      const from = FROM[i];
      const to = TO[i];
      const c = CAPS[i];
      FROM[i] = FROM[start + nth];
      TO[i] = TO[start + nth];
      CAPS[i] = CAPS[start + nth];
      RANK[i] = RANK[start + nth];
      i = start + nth;
      FROM[i] = from;
      TO[i] = to;
      CAPS[i] = c;
      turn(i, side);
      let score;
      if (!nth) score = -search(-side, next, -beta, -alpha, ply + 1);
      else {
        // the rest need only be shown to be worse, and late ones with less care
        const less = !jumps && nth > 3 && ahead > 2 ? 1 + (nth > 7) : 0;
        score = -search(-side, next - less, -alpha - 1, -alpha, ply + 1);
        if (score > alpha && less) score = -search(-side, next, -alpha - 1, -alpha, ply + 1);
        if (score > alpha && score < beta) score = -search(-side, next, -beta, -alpha, ply + 1);
      }
      back(i);
      if (late) {
        end = start;
        return 0;
      }
      if (score > top) {
        top = score;
        best = (from << 5) | to;
      }
      alpha = Math.max(alpha, score);
      if (alpha >= beta) {
        if (!jumps) liked[best] += ahead * ahead;
        break;
      }
    }
    end = start;
    lock[slot] = hashB;
    depth[slot] = Math.max(ahead, 0);
    bestMove[slot] = best;
    kind[slot] = top >= beta ? 1 : top <= low ? -1 : 0;
    // Stryker disable EqualityOperator: no position is worth exactly that
    value[slot] = top > WIN - 200 ? top + ply : top < 200 - WIN ? top - ply : top;
    // Stryker restore EqualityOperator
    return top;
  }

  // Every move with its value, best first: looks one move deeper at a time until `deepest` or until the time runs out.
  // seen: keys of positions already played, which count for little, so that it gets on with the game.
  function rate(position, { ms, deepest, seen, exact }) {
    const side = position.side;
    const all = core.moves(position);
    const code = m => {
      let caps = 0;
      for (const c of m.caps) caps |= 1 << small(c);
      return [small(m.from), small(m.path.at(-1)), caps];
    };
    load(position);
    liked.fill(0);
    end = takenEnd = count = 0;
    late = false;
    stop = now() + ms;
    let root = all.map(m => ({ m, v: 0, again: seen.includes(core.key(core.play(position, m))) }));
    let reached = 0;
    for (let ahead = 1; ahead <= deepest && root.length && !(root.length === 1 && ahead > 1); ahead++) {
      let a = -Infinity;
      const next = [];
      for (const { m, again } of root) {
        [FROM[0], TO[0], CAPS[0]] = code(m);
        end = 1;
        path[0] = hashA ^ (side === 1 ? 0 : TURN);
        turn(0, side);
        let v = -search(-side, ahead - 1, -Infinity, exact || again ? Infinity : -a, 1);
        back(0);
        if (again) v = Math.round(v * 0.2);
        next.push({ m, v, again });
        a = Math.max(a, v);
      }
      if (late) break;
      root = next.sort((x, y) => y.v - x.v);
      reached = ahead;
      // Stryker disable EqualityOperator: no position is worth exactly that
      if (Math.abs(root[0].v) > WIN - 200) break; // won or lost for certain
    }
    // Stryker restore EqualityOperator
    return { rated: root, depth: reached, count };
  }
  // luck: a number from 0 up to 1. With it, one of the moves that are nearly as good as the best is played, so that games differ.
  function think(position, { ms, deepest = 60, seen, luck }) {
    // Stryker disable EqualityOperator: exactly four less is neither here nor there
    const vary = luck !== undefined;
    const { rated, depth: d, count: n } = rate(position, { ms, deepest, seen, exact: vary });
    const good = rated.filter(r => r.v > rated[0].v - 4);
    const pick = rated[vary ? Math.floor(luck * good.length) : 0];
    // Stryker restore EqualityOperator
    return { move: pick?.m ?? null, score: pick?.v ?? 0, depth: d, count: n };
  }
  // For learning: what a position is made of. The numbers in `learned` that it adds up, with the sign each has for side 1.
  function parts(position) {
    load(position);
    const on = [];
    for (let n = 0; n < SHAPES.length; n++) on.push(n * EACH + shape[n]);
    return { on, b: board.slice(), left: left.slice() };
  }
  return {
    think,
    rate,
    worth: p => {
      load(p);
      return worth(p.side);
    },
    parts,
    COUNT,
    KINGS,
    EXTRA,
    EACH,
    SHAPES,
  };
}

// What it learned, as scripts/train.mjs packs it in src/mind.bin.
export function mindNumbers(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  const shapes = 16 * 6561;
  const out = new Float32Array(shapes + 36);
  for (let i = 0; i < 36; i++) out[shapes + i] = view.getInt16(shapes + 2 * i, true) / 16;
  for (let i = 0; i < shapes; i++) out[i] = view.getInt8(i);
  return out;
}
