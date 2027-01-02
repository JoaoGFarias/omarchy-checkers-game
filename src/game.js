// ---- Checkers ------------------------------------------------------------------------------------
const SIDE_CSS = [PALETTE.red, '#' + PALE.getHexString()];
const RING_CSS = contrast(PALETTE.red, '#ffffff') > contrast(PALETTE.red, '#000000') ? '#f4f1ea' : '#17161a';
const tallyKey = () => `${opt.level}`;
const showExtra = () => goodRow('openings', [say('usual'), say('byLot')], opt.lot, n => choose('lot', n));
const extraInput = key => key === 'b' && (choose('lot', 1 - opt.lot), true);
// The two best levels of play: the plain search, and for Master and hints the fast one with what it has learned.
const core = checkersCore();
const sideOf = turn => (turn ? -1 : 1);
const LEARNED = '@file mind.bin';
let mind = null;
function work(job) {
  if (job.review) return core.review(job.review, job.who, job.lot);
  if (job.level === 3) {
    mind ??= checkersMind(core, mindNumbers(Uint8Array.from(atob(LEARNED), c => c.charCodeAt(0))));
    const { move, depth, count } = mind.think(job.p, {
      ms: job.brief ? 120 : (job.ms ?? 1600),
      seen: job.seen,
      ...(job.seen.length < 8 && !job.ms ? { luck: (job.seed / 1e9) % 1 } : {}),
    });
    return { move, depth, runs: count };
  }
  return core.think(job.p, job.brief ? Math.min(job.level, 1) : job.level, job.seen, job.seed);
}

const threadSource = () =>
  `${checkersCore}\n${checkersMind}\n${mindNumbers}\nconst core = checkersCore(), LEARNED = '${LEARNED}'; let mind = null;\n${work}`;
let game = null;
let views = new Map();
let at = { r: 5, c: 2 };
let sel = null;
let way = [];
let hint = null;
let board;
let discs;
let crown;
let squareMark;
let inlaid;
let rings = [];
let dots = [];
let lastMarks = [];
let matrix;
let moving = true;
let closing = null; // how the game ended: { why, winner, place: the square it ended on }
let told = '';
const X = c => c - 3.5;
const Z = r => r - 3.5;
const flipped = () => !game.two && game.me === 1;
const last = a => a[a.length - 1];
function buildDisc() {
  const profile = [
    [0, 0],
    [0.38, 0],
    [0.42, 0.03],
    [0.42, 0.15],
    [0.385, 0.19],
    [0.33, 0.19],
    [0.31, 0.155],
    [0.25, 0.155],
    [0.23, 0.185],
    [0.17, 0.185],
    [0.15, 0.155],
    [0, 0.155],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(profile, 48);
}

function buildCrown() {
  const s = new THREE.Shape();
  s.moveTo(-0.2, -0.13);
  s.lineTo(0.2, -0.13);
  s.lineTo(0.24, 0.13);
  s.lineTo(0.1, 0);
  s.lineTo(0, 0.18);
  s.lineTo(-0.1, 0);
  s.lineTo(-0.24, 0.13);
  s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
  e.rotateX(-Math.PI / 2);
  return e;
}

function build() {
  document.body.style.setProperty('--ring', RING_CSS);
  buildTable(8.6);
  buildGlow(0.35, 0.75);
  candle(-6.6, -3.6, 1.1);
  candle(6.6, -3.9, 0.7);
  board = new THREE.Group();
  scene.add(board);
  const frame = matte(mix(WOOD, '#000000', 0.5));
  put(board, new THREE.BoxGeometry(9.1, 0.42, 9.1), frame, 0, -0.29, 0);
  put(board, new THREE.BoxGeometry(8.24, 0.06, 8.24), matte(PALETTE.yellow, 0.4), 0, -0.07, 0);
  const lightWood = mix(WOOD, DARK ? PALE : '#ffffff', 0.25);
  const darkWood = mix(mix(WOOD, PALETTE.green, 0.45), '#000000', DARK ? 0.55 : 0.4);
  const S = 1024 / 8;
  const face = canvasTexture(1024, x => {
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        x.save();
        x.beginPath();
        x.rect(c * S, r * S, S, S);
        x.clip();
        x.translate(c * S, r * S);
        grain(x, S, (r + c) % 2 ? darkWood : lightWood, 16);
        x.restore();
      }
  });
  const faceMesh = put(board, new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: face, roughness: 0.65 }), 0, -0.035, 0);
  faceMesh.rotation.x = -Math.PI / 2;
  faceMesh.castShadow = false;
  discs = buildDisc();
  crown = buildCrown();
  matrix = [matte(PALETTE.red, 0.45), matte(PALE, 0.45)];
  matrix.ring = matte(RING_CSS, 0.35);
  inlaid = new THREE.RingGeometry(0.256, 0.304, 40);
  matrix.gold = new THREE.MeshStandardMaterial({
    color: PALETTE.yellow,
    roughness: 0.3,
    emissive: PALETTE.yellow,
    emissiveIntensity: 0.35,
  });
  const flat = (geometry, color, y, opacity = 1) => {
    const m = put(board, geometry, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity }), 0, y, 0, false);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    return m;
  };
  const ring = new THREE.RingGeometry(0.43, 0.485, 40);
  const dot = new THREE.CircleGeometry(0.17, 28);
  const square = new THREE.PlaneGeometry(1, 1);
  const box = new THREE.RingGeometry(0.62, 0.7, 4, 1, Math.PI / 4);
  rings = Array.from({ length: 12 }, () => flat(ring, PALETTE.accent, 0));
  dots = Array.from({ length: 16 }, () => flat(dot, PALETTE.green, 0.01));
  lastMarks = [0, 1].map(() => flat(square, PALETTE.yellow, -0.025, 0.28));
  squareMark = flat(box, mix(PALETTE.accent, '#ffffff', DARK ? 0.35 : 0), 0.012);
}

const home = new THREE.Vector3();
let near = 0; // 0: the camera is where it always is, 1: close to where the game ended
function resized() {
  fitCamera(11.6, 9.6, { tilt: 1.02, target: [0, 0, 0.15], margin: 0.87 });
  home.copy(camera.position);
  near = 0;
  fitPixels();
  shadows(true);
}

// Red's pieces carry an inlaid ring, so the sides are told apart where a theme makes them two shades of one colour.
function inlay(d, y) {
  if (!d.userData.side) put(d, inlaid, matrix.ring, 0, y + 0.158, 0, false).rotation.x = -Math.PI / 2;
}

function disc(piece) {
  const d = new THREE.Group();
  const side = piece > 0 ? 0 : 1;
  put(d, discs, matrix[side]);
  d.userData.side = side;
  inlay(d, 0);
  if (Math.abs(piece) === 2) crownDisc(d);
  return d;
}

function crownDisc(d) {
  if (d.userData.king) return;
  d.userData.king = true;
  put(d, discs, matrix[d.userData.side], 0, 0.19, 0);
  inlay(d, 0.19);
  put(d, crown, matrix.gold, 0, 0.37, 0.02).rotation.y = flipped() ? Math.PI : 0;
}

const trayAt = (side, n) => [
  (side ? 1 : -1) * (5.1 + (n > 5 ? 0.92 : 0)),
  -0.45 + ((n % 6) % 3) * 0.19,
  (side ? -1 : 1) * (3.6 - Math.floor((n % 6) / 3) * 0.95),
];
function layout() {
  for (const v of [...board.children].filter(v => v.userData.piece)) board.remove(v);
  views = new Map();
  board.rotation.y = flipped() ? Math.PI : 0;
  const out = [12, 12];
  game.p.b.forEach((piece, i) => {
    if (!piece) return;
    const d = disc(piece);
    d.userData.piece = true;
    d.position.set(X(i & 7), 0, Z(i >> 3));
    board.add(d);
    views.set(i, d);
    out[piece > 0 ? 0 : 1]--;
  });
  game.out = out;
  out.forEach((n, side) => {
    for (let k = 0; k < n; k++) {
      const d = disc(side ? -1 : 1);
      d.userData.piece = true;
      d.position.set(...trayAt(side, k));
      board.add(d);
    }
  });
}

const { replay, advance, restore: goodSave, verdict, undoTo, sameMove } = checkersGame(core);
const keep = () => {
  if (!FIXED_SEED) saved.set('state', { list: game.list, two: game.two, level: game.level, me: game.me, lot: game.lot });
};

function reset() {
  hush();
  scenes = [];
  const old = savedGame();
  game =
    (!fresh && old) ||
    replay(opt.lot ? core.lots(n => Math.floor(random() * n)) : [], { two: opt.two, level: opt.level, me: opt.side, lot: opt.lot ? 3 : 0 });
  look = closing = null;
  fresh = false;
  score = 0;
  sel = hint = null;
  way = [];
  at = { r: 5, c: 2 };
  if (flipped()) at = { r: 2, c: 5 };
  lastPointer.copy(pointer);
  layout();
  showChoices(old);
  nextTurn();
}

const mine = () => game.two || game.turn === game.me;
function nextTurn() {
  game.moves = core.moves(game.p);
  sel = null;
  way = [];
  hint = null;
}

function over() {
  const end = verdict(game);
  if (!end) return false;
  const { winner } = end;
  const ended = last(game.list);
  closing = { ...end, place: ended && (last(ended.caps) ?? last(ended.path)) };
  const why = say(end.why, { who: SIDES[game.turn] });
  if (winner === null) finish(0, say('drawn'), why);
  else
    finish(
      game.two || winner === game.me ? 1 : -1,
      game.two ? winsTitle(winner) : say(winner === game.me ? 'victory' : 'defeat'),
      say('after', { why, n: game.list.length }),
    );
  return true;
}

function commit(move) {
  const disc = views.get(move.from);
  const turn = game.turn;
  const before = game.p.b[move.from];
  let from = move.from;
  sel = hint = null;
  way = [];
  game.moves = [];
  views.delete(move.from);
  move.path.forEach((to, leg) => {
    const a = [X(from & 7), Z(from >> 3)];
    const b = [X(to & 7), Z(to >> 3)];
    const cap = move.caps[leg];
    step(
      cap === undefined ? 0.2 : 0.27,
      k => {
        const e = k * k * (3 - 2 * k);
        disc.position.set(a[0] + (b[0] - a[0]) * e, Math.sin(k * Math.PI) * (cap === undefined ? 0.18 : 0.95), a[1] + (b[1] - a[1]) * e);
      },
      () => {
        clop(to, Math.abs(before) === 2, leg);
        if (cap === undefined) return;
        const v = views.get(cap);
        views.delete(cap);
        shake = 0.12;
        sound(330 * 1.19 ** leg, 0.12, 'triangle', 330 * 1.19 ** leg, 0.12);
        flying.push({ v, from: v.position.clone(), to: new THREE.Vector3(...trayAt(1 - turn, game.out[1 - turn]++)), t: -0.02 * leg });
      },
    );
    from = to;
  });
  tell(
    say(move.caps.length ? 'took' : 'moved', {
      who: SIDES[turn],
      from: square(move.from),
      to: square(last(move.path)),
      n: move.caps.length,
    }),
  );
  advance(game, move);
  const crowned = Math.abs(game.p.b[last(move.path)]) === 2 && Math.abs(before) === 1;
  if (crowned) tell(say('crowned', { who: SIDES[turn], at: square(last(move.path)) }));
  views.set(from, disc);
  if (crowned)
    step(
      0.35,
      k => {
        disc.rotation.y = k * Math.PI * 2;
        disc.position.y = Math.sin(k * Math.PI) * 0.5;
        if (k > 0.5) crownDisc(disc);
      },
      () => {
        disc.rotation.y = 0;
        crownDisc(disc);
        stack(last(move.path));
        [660, 880, 1100].forEach((f, i) => setTimeout(() => sound(f, 0.16, 'triangle', f, 0.12), 110 + i * 70));
      },
    );
  step(0, null, () => {
    nextTurn();
    if (!over()) {
      keep();
      if (game.moves[0].caps.length && mine() && !game.told) {
        game.told = true;
        herald(say('mustJump'), 1.8);
      }
    }
  });
}

// ---- Sound: wood on wood ----------------------------------------------------------------------
const SOUND_KINDS = { effects: 5, surroundings: 5, music: 5 };
const SOUND_SAMPLES = { effects: () => clop(0, false) };
const STOVE = [
  { kind: 'hiss', low: 230, high: 45, volume: 0.0045, sway: [2, 0.4] }, // the room
  { kind: 'hiss', low: 700, high: 150, volume: 0.0016, sway: [21, 0.6] }, // the fire drawing
  { kind: 'drops', times: 44, tone: [500, 2400], decay: 340, volume: 0.015 }, // the wood cracking
];
// From which side a place on the board, or a tray, is heard. The board is turned for whoever plays White.
const across = x => (flipped() ? -x : x) / 8;

// A piece is set down on a square. A king is two discs: lower, and with a second click. Each jump of a run is a little higher.
function clop(to, king, leg = 0) {
  const pan = across(X(to & 7));
  const pitch = (1 + leg * 0.07) * (king ? 0.8 : 1);
  knockOn('wood', { volume: 0.26, pitch, pan });
  if (king) knockOn('wood', { volume: 0.12, pitch: pitch * 1.3, pan, wait: 0.055 });
}

// A captured piece comes to rest in the tray.
const land = v => knockOn('wood', { volume: 0.13, pitch: 1.35, pan: across(v.position.x) });
// Crowning: a disc is set on a disc.
const stack = square_ =>
  [0, 0.035].forEach(wait => knockOn('wood', { volume: 0.2, pitch: wait ? 1.2 : 0.9, pan: across(X(square_ & 7)), wait }));

// Somebody gives up: a hand sweeps the board.
function sweep() {
  noise(0.5, 0.11, 1100);
  for (let i = 0; i < 9; i++)
    knockOn('wood', {
      volume: 0.07 + Math.random() * 0.08,
      pitch: 0.95 + Math.random() * 0.4,
      pan: i / 8 - 0.5,
      wait: 0.04 + (i + Math.random()) * 0.045,
    });
}

// A move in the look back is a soft slide, lower the more it cost.
function slide(cost) {
  const much = clamp((cost - 0.07) / 0.43, 0, 1);
  noise(0.22, 0.09, 2400 - 1700 * much);
  sound(340 - 170 * much, 0.2, 'triangle', 300 - 170 * much, 0.07);
}

// A win has its four notes on wood, a loss its falling tone, a draw two equal knocks.
function endSound(result) {
  const gaveUp = closing?.why === 'resigned';
  if (gaveUp) sweep();
  if (result === 0) [0, 0.24].forEach(wait => knockOn('wood', { volume: 0.3, wait }));
  else if (result > 0) {
    knockOn('wood', { volume: 0.14, pitch: 0.75 });
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => sound(f, 0.3, 'triangle', f, 0.13), i * 110));
  } else if (!gaveUp) {
    knockOn('wood', { volume: 0.14, pitch: 0.55 });
    sound(330, 0.5, 'triangle', 220, 0.14);
  }
}

let flying = [];
// The squares as buttons for a screen reader, named as in chess, and what stands where.
const square = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
const pieceName = v => say(Math.abs(v) === 2 ? 'king' : 'man', { who: SIDES[v > 0 ? 0 : 1] });
const standing = () =>
  sentences(
    [
      $('turn').textContent,
      $('count').textContent,
      ...[1, -1].map(s =>
        say('stand', {
          who: SIDES[s > 0 ? 0 : 1],
          list: listed(
            [...game.p.b.keys()]
              .filter(i => game.p.b[i] * s > 0)
              .map(i => (Math.abs(game.p.b[i]) === 2 ? say('withKing', { at: square(i) }) : square(i))),
            LANG,
          ),
        }),
      ),
    ],
    LANG,
  );
function readOut(idle) {
  const froms = new Set(game.moves.map(m => m.from));
  const lands = new Set(sel === null ? [] : open().flatMap(m => [m.path[way.length], last(m.path)]));
  mirror(
    say('board'),
    game.p.b.map((v, i) =>
      listed(
        [
          square(i),
          v ? pieceName(v) : say('empty'),
          ...(idle && i === sel
            ? [say('chosen')]
            : idle && lands.has(i)
              ? [say('canLand')]
              : idle && sel === null && froms.has(i)
                ? [say('canMove')]
                : []),
        ],
        LANG,
      ),
    ),
    at.r * 8 + at.c,
    i => {
      if (state !== 'playing' || !mine() || scenes.length || look) return;
      at = { r: i >> 3, c: i & 7 };
      press(i);
    },
  );
}

const resting = () => state === 'playing' && !moving;
// After a game: the moves that cost most, one at a time, on the board as it stood.
let look = null;
function review() {
  if (!game.list.length || waiting) return;
  const was = state;
  const whole = game;
  const who = game.two ? 0 : game.me;
  put_('over-best', say('reviewWait'));
  ask({ review: game.list, who, lot: game.lot }, async list => {
    if (game !== whole || state !== was) return;
    if (!list.length) {
      put_('over-best', say('reviewNone'));
      tell(say('reviewNone'));
      return;
    }
    if (game.two) list = [...list];
    put_('over-best', '');
    look = { list, k: 0, whole, was };
    show('playing');
    turnTo(0);
  });
}

function turnTo(k) {
  look.k = clamp(k, 0, look.list.length - 1);
  const { n, move, better, cost } = look.list[look.k];
  game = replay(look.whole.list.slice(0, n), look.whole);
  layout();
  nextTurn();
  hint = better;
  sel = better.from;
  look.text = say('reviewMove', {
    k: look.k + 1,
    of: look.list.length,
    n: n + 1,
    from: square(move.from),
    to: square(last(move.path)),
    from2: square(better.from),
    to2: square(last(better.path)),
    cost: Math.round(cost * 100),
  });
  tell(look.text);
  slide(cost);
}

function browse() {
  if (wasPressed('left')) turnTo(look.k - 1);
  else if (wasPressed('right')) turnTo(look.k + 1);
  else if (wasPressed('action') || wasPressed('cancel') || wasClicked(0)) {
    if (wasPressed('cancel') || look.k === look.list.length - 1) {
      const { whole, was } = look;
      look = null;
      game = whole;
      layout();
      nextTurn();
      show(was);
    } else turnTo(look.k + 1);
  }
}

$('review').onclick = review;
addEventListener('keydown', e => {
  if ((state === 'over' || state === 'won') && e.key.toLowerCase() === 'e' && !e.repeat && !e.ctrlKey && !e.metaKey) review();
});

// Choosing a move: a piece, then where it lands. Only a jump that forks needs each landing pointed out.
const from = i => game.moves.filter(m => m.from === i);
const open = () => (sel === null ? [] : from(sel).filter(m => way.every((s, n) => m.path[n] === s)));
function press(i) {
  if ((sel !== null && i !== sel) || way.length) {
    const list = open();
    const ends = list.filter(m => last(m.path) === i);
    const nexts = list.filter(m => m.path[way.length] === i);
    if (ends.length === 1) return commit(ends[0]);
    if (nexts.length) {
      way.push(i);
      const left = open();
      const done = left.find(m => m.path.length === way.length);
      if (left.length === 1 || done) commit(done ?? left[0]);
      else sound(500, 0.05, 'triangle');
      return;
    }
  }
  if (from(i).length) {
    sel = sel === i ? null : i;
    way = [];
    sound(520, 0.05, 'triangle', 640, 0.1);
    return;
  }
  const own = game.p.b[i] * sideOf(game.turn) > 0;
  if (own)
    (urge(say(game.moves[0]?.caps.length ? 'otherJumps' : 'blockedPiece')),
      herald(say(game.moves[0]?.caps.length ? 'otherJumps' : 'blockedPiece')));
  sel = null;
  way = [];
  sound(150, 0.09, 'triangle', 110, 0.12);
}

function undo() {
  const n = undoTo(game);
  if (n < 0) return void sound(150, 0.09, 'triangle', 110, 0.12);
  hush();
  scenes = [];
  flying = [];
  game = replay(game.list.slice(0, n), { two: game.two, level: game.level, me: game.me, lot: game.lot, told: game.told });
  layout();
  nextTurn();
  if (game.list.length) keep();
  else saved.remove_('state');
  sound(400, 0.1, 'triangle', 280, 0.12);
}

const think = (level, done, ms) => ask({ p: game.p, level, ms, seen: game.seen, seed: 1 + Math.floor(random() * 1e9) }, done);
function askHint() {
  if (!mine() || scenes.length || waiting || answer) return;
  think(
    3,
    r => {
      hint = r.move;
      if (hint) {
        at = { r: hint.from >> 3, c: hint.from & 7 };
        sel = hint.from;
        way = [];
        urge(say('hintSaid', { from: square(hint.from), to: square(last(hint.path)) }));
        sound(880, 0.1, 'triangle', 990, 0.1);
      }
    },
    500,
  );
}

function update(dt) {
  runScenes(dt);
  if (state !== 'playing') return;
  if (look) return browse();
  if (wasPressed('info')) return urge(standing());
  if (wasPressed('undo')) return undo();
  hear();
  if (scenes.length || state !== 'playing') return;
  if (!mine()) {
    if (!waiting && !answer) think(game.level, r => commit(game.moves.find(m => sameMove(m, r.move)) ?? game.moves[0]));
    return;
  }
  if (wasPressed('hint')) return askHint();
  const s = flipped() ? -1 : 1;
  const dc = (wasPressed('right') ? 1 : 0) - (wasPressed('left') ? 1 : 0);
  const dr = (wasPressed('down') ? 1 : 0) - (wasPressed('up') ? 1 : 0);
  if (dc || dr) {
    at = { r: clamp(at.r + dr * s, 0, 7), c: clamp(at.c + dc * s, 0, 7) };
    sound(300, 0.025, 'triangle', 300, 0.05);
  }
  const click = wasClicked(0);
  if (pointerMoved() || click) {
    const p = pickPlane(0.1);
    if (p) {
      board.worldToLocal(p);
      const c = Math.floor(p.x + 4);
      const r = Math.floor(p.z + 4);
      if (r >= 0 && c >= 0 && r < 8 && c < 8) {
        at = { r, c };
        if (click) press(r * 8 + c);
      }
    }
  } else if (wasPressed('action')) press(at.r * 8 + at.c);
  else if (wasPressed('cancel')) {
    sel = null;
    way = [];
  }
}

let heard = ''; // Pieces that were taken fly to the tray.
function flyTaken(dt) {
  if (state !== 'paused')
    for (const f of flying) {
      f.t = state === 'ending' && calm() ? 1 : f.t + dt * (state === 'ending' ? 1.1 : 2.2);
      const k = clamp(f.t, 0, 1);
      const e = 1 - (1 - k) ** 2;
      f.v.position.lerpVectors(f.from, f.to, e);
      f.v.position.y += Math.sin(k * Math.PI) * 1.6;
      f.v.rotation.x = (1 - k) * k * 9;
    }
  flying = flying.filter(f => f.t < 1 || ((f.v.rotation.x = 0), f.v.position.copy(f.to), land(f.v), false));
}

// How a game ended is seen before the words cover it: the last piece falls and the camera goes near, or those who can't
// move are ringed and stir in vain. Then the winner's pieces hop, one after the other. After a draw the board just stands.
const lastMoment = () => (!closing ? 0 : closing.why === 'gone' || closing.why === 'blocked' ? 3 : 2.2);
const stuck = () =>
  state === 'ending' && closing?.why === 'blocked' ? [...views.keys()].filter(i => game.p.b[i] * sideOf(closing.winner) < 0) : [];
function playEnd(dt) {
  const goal = state === 'ending' && closing?.why === 'gone' && !calm() ? 1 : 0;
  if (goal || near) {
    near = damp(near, goal, 3, dt);
    if (!goal && near < 0.001) near = 0;
    const turn = flipped() ? -1 : 1;
    const x = X(closing ? closing.place & 7 : 3.5) * turn;
    const z = Z(closing ? closing.place >> 3 : 3.5) * turn;
    camera.position.set(home.x + near * 0.45 * x, home.y * (1 - 0.3 * near), home.z * (1 - 0.3 * near) + near * 0.45 * z);
  }
  if (state !== 'ending' || !closing || calm()) return;
  const t = sinceEnd();
  for (const i of stuck()) views.get(i).rotation.y = t > 0.3 && t < 1 ? Math.sin(t * 38) * 0.07 : 0;
  if (closing.winner === null) return;
  const start = closing.why === 'resigned' ? 0.4 : 1.1;
  const own = [...views.keys()].filter(i => game.p.b[i] * sideOf(closing.winner) > 0);
  own.forEach((i, n) => {
    const k = (t - start - n * 0.07) / 0.4;
    if (k > 0 && k < 1) views.get(i).position.y = Math.sin(k * Math.PI) * 0.7;
  });
}

// Rings under the pieces that may move, or under the chosen one.
function markMoves(idle, pulse) {
  const held = stuck();
  const froms = held.length ? held : idle && sel === null ? [...new Set(game.moves.map(m => m.from))] : sel !== null ? [sel] : [];
  rings.forEach((m, n) => {
    m.visible = n < froms.length;
    if (m.visible) {
      m.position.set(X(froms[n] & 7), 0.004, Z(froms[n] >> 3));
      m.scale.setScalar(sel === null ? 1 : 1.03 + 0.05 * pulse);
    }
  });
}

// Where the last move went from and to.
function markLast() {
  const m = look ? look.list[look.k].move : last(game.list);
  lastMarks.forEach((k, n) => {
    k.visible = !!m;
    if (m) {
      const i = n ? last(m.path) : m.from;
      k.position.set(X(i & 7), -0.025, Z(i >> 3));
    }
  });
}

function showStatus(playing, idle) {
  const name = SIDES[game.turn];
  const text = look ? say('reviewing') : say(game.two ? 'turnOf' : mine() ? 'yourTurn' : 'thinks', { who: name });
  put_('turn', text);
  $('turn').hidden = state === 'ending';
  if (!playing) heard = '';
  else if (heard !== text) {
    heard = text;
    tell(text);
  }
  $('turn').dataset.side = game.turn;
  put_('count', say('left', { a: SIDES[0], x: 12 - game.out[0], b: SIDES[1], y: 12 - game.out[1] }));
  put_('foe', game.two ? say('twoPlayers') : LEVEL_NAMES[game.level]);
  put_(
    'tip',
    look
      ? `${look.text} · ← → X`
      : !idle
        ? ''
        : say(way.length || sel !== null ? 'tipLand' : game.moves[0]?.caps.length ? 'tipJump' : 'tipPiece'),
  );
  $('hint').disabled = $('undo').disabled = !!look || state === 'ending';
  $('review').hidden = !game.list.length;
}

// Dots where the chosen piece may go. The hint's is larger.
function markLandings(idle, pulse) {
  const spots = idle
    ? [...new Set(open().flatMap(m => [m.path[way.length], last(m.path)]))].filter(s => s !== undefined && !way.includes(s))
    : [];
  dots.forEach((m, n) => {
    m.visible = n < spots.length;
    if (m.visible) {
      m.position.set(X(spots[n] & 7), 0.01, Z(spots[n] >> 3));
      m.scale.setScalar(hint && last(hint.path) === spots[n] ? 1.5 + 0.5 * pulse : 1);
    }
  });
}

// whose turn was last read out
function draw(dt) {
  if (state !== 'playing' && !scenes.length) hear();
  drawTable(dt);
  moving = scenes.length > 0 || flying.length > 0 || moving === 1;
  flyTaken(dt);
  shadows(moving || state !== 'playing' || sel !== null || look !== null || told === '');
  const playing = state === 'playing';
  const idle = playing && mine() && !scenes.length && !look;
  const pulse = 0.5 + 0.5 * Math.sin(clock * 5);
  music(110, [0, 2, 3, 5, 7, 9, 10], false, playing || state === 'title');
  ambience('stove', STOVE, playing || state === 'title'); // first heard, and made, on the title
  markMoves(idle, pulse);
  markLandings(idle, pulse);
  markLast();
  squareMark.visible = idle;
  squareMark.position.x = damp(squareMark.position.x, X(at.c), 30, dt);
  squareMark.position.z = damp(squareMark.position.z, Z(at.r), 30, dt);
  if (sel !== null && views.get(sel) && !scenes.length) views.get(sel).position.y = damp(views.get(sel).position.y, 0.18, 18, dt);
  if (!scenes.length) for (const [i, v] of views) if (i !== sel) v.position.y = damp(v.position.y, 0, 18, dt);
  playEnd(dt);
  document.body.classList.toggle('playing', playing || state === 'ending');
  if (heraldTimer > 0 && (heraldTimer -= dt) <= 0) $('herald').classList.remove('show');
  showStatus(playing, idle);
  const now = [game.list.length, sel, way.length, at.r, at.c, idle].join();
  if (now !== told) {
    told = now;
    readOut(idle);
  }
}
