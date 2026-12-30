// ---- Checkers ------------------------------------------------------------------------------------
const tallyKey = () => `${opt.level}`, showExtra = () => {}, extraInput = () => false;
const core = checkersCore(), sideOf = turn => turn ? -1 : 1; function work(job) { return core.think(job.p, job.brief ? Math.min(job.level, 1) : job.level, job.seen, job.seed); }
const threadSource = () => `${checkersCore}\nconst core = checkersCore();\n${work}`;
let g = null, views = new Map(), at = { r: 5, c: 2 }, sel = null, way = [], hint = null, board, discs, crown, squareMark, rings = [], dots = [], lastMarks = [], M2;
const X = c => c - 3.5, Z = r => r - 3.5, flipped = () => !g.two && g.me === 1, last = a => a[a.length - 1];
function buildDisc() {
  const p = [[0, 0], [0.38, 0], [0.42, 0.03], [0.42, 0.15], [0.385, 0.19], [0.33, 0.19], [0.31, 0.155], [0.25, 0.155], [0.23, 0.185], [0.17, 0.185], [0.15, 0.155], [0, 0.155]].map(([x, y]) => new THREE.Vector2(x, y)); return new THREE.LatheGeometry(p, 48);
}
function buildCrown() { const s = new THREE.Shape(); s.moveTo(-0.2, -0.13); s.lineTo(0.2, -0.13); s.lineTo(0.24, 0.13); s.lineTo(0.1, 0); s.lineTo(0, 0.18); s.lineTo(-0.1, 0); s.lineTo(-0.24, 0.13); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); e.rotateX(-Math.PI / 2); return e; }
function build() {
  buildTable(8.6); buildGlow(0.35, 0.75); candle(-6.6, -3.6, 1.1); candle(6.6, -3.9, 0.7); board = new THREE.Group(); scene.add(board);
  const frame = matte(mix(WOOD, '#000000', 0.5)); put(board, new THREE.BoxGeometry(9.1, 0.42, 9.1), frame, 0, -0.29, 0); put(board, new THREE.BoxGeometry(8.24, 0.06, 8.24), matte(PALETTE.yellow, 0.4), 0, -0.07, 0);
  const lightWood = mix(WOOD, DARK ? PALE : '#ffffff', 0.25), darkWood = mix(mix(WOOD, PALETTE.green, 0.45), '#000000', DARK ? 0.55 : 0.4), S = 1024 / 8;
  const face = canvasTexture(1024, x => { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { x.save(); x.beginPath(); x.rect(c * S, r * S, S, S); x.clip(); x.translate(c * S, r * S); grain(x, S, (r + c) % 2 ? darkWood : lightWood, 16); x.restore(); } });
  const faceMesh = put(board, new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: face, roughness: 0.65 }), 0, -0.035, 0); faceMesh.rotation.x = -Math.PI / 2; faceMesh.castShadow = false;
  discs = buildDisc(); crown = buildCrown(); M2 = [matte(PALETTE.red, 0.45), matte(PALE, 0.45)]; M2.gold = new THREE.MeshStandardMaterial({ color: PALETTE.yellow, roughness: 0.3, emissive: PALETTE.yellow, emissiveIntensity: 0.35 });
  const flat = (geometry, color, y, opacity = 1) => { const m = put(board, geometry, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity }), 0, y, 0, false); m.rotation.x = -Math.PI / 2; m.visible = false; return m; };
  const ring = new THREE.RingGeometry(0.43, 0.485, 40), dot = new THREE.CircleGeometry(0.17, 28), square = new THREE.PlaneGeometry(1, 1), box = new THREE.RingGeometry(0.62, 0.7, 4, 1, Math.PI / 4);
  rings = Array.from({ length: 12 }, () => flat(ring, PALETTE.accent, 0)); dots = Array.from({ length: 16 }, () => flat(dot, PALETTE.green, 0.01)); lastMarks = [0, 1].map(() => flat(square, PALETTE.yellow, -0.025, 0.28)); squareMark = flat(box, mix(PALETTE.accent, '#ffffff', DARK ? 0.35 : 0), 0.012);
}
function resized() { fitCamera(11.6, 9.6, { tilt: 1.02, target: [0, 0, 0.15], margin: 0.87 }); fitPixels(); shadows(true); }
function disc(piece) { const d = new THREE.Group(), side = piece > 0 ? 0 : 1; put(d, discs, M2[side]); d.userData.side = side; if (Math.abs(piece) === 2) crownDisc(d); return d; }
function crownDisc(d) { if (d.userData.king) return; d.userData.king = true; put(d, discs, M2[d.userData.side], 0, 0.19, 0); put(d, crown, M2.gold, 0, 0.37, 0.02).rotation.y = flipped() ? Math.PI : 0; }
const trayAt = (side, n) => [(side ? 1 : -1) * (5.1 + (n > 5 ? 0.92 : 0)), -0.45 + (n % 6 % 3) * 0.19, (side ? -1 : 1) * (3.6 - Math.floor(n % 6 / 3) * 0.95)];
function layout() {
  for (const v of [...board.children].filter(v => v.userData.piece)) board.remove(v); views = new Map(); board.rotation.y = flipped() ? Math.PI : 0;
  const out = [12, 12]; g.p.b.forEach((piece, i) => { if (!piece) return; const d = disc(piece); d.userData.piece = true; d.position.set(X(i & 7), 0, Z(i >> 3)); board.add(d); views.set(i, d); out[piece > 0 ? 0 : 1]--; });
  g.out = out; out.forEach((n, side) => { for (let k = 0; k < n; k++) { const d = disc(side ? -1 : 1); d.userData.piece = true; d.position.set(...trayAt(side, k)); board.add(d); } });
}
const { replay, advance, restore: goodSave, verdict, undoTo, sameMove } = checkersGame(core);
const keep = () => { if (!FIXED_SEED) saved.set('state', { list: g.list, two: g.two, level: g.level, me: g.me }); };
function reset() {
  hush(); scenes = []; const old = savedGame(); g = (!fresh && old) || replay([], { two: opt.two, level: opt.level, me: opt.side }); fresh = false; score = 0; sel = hint = null; way = []; at = { r: 5, c: 2 }; if (flipped()) at = { r: 2, c: 5 }; lastPointer.copy(pointer); layout(); showChoices(old); nextTurn();
}
const mine = () => g.two || g.turn === g.me;
function nextTurn() { g.moves = core.moves(g.p); sel = null; way = []; hint = null; }
const WHY = { gone: name => `${name} has no pieces left`, blocked: name => `${name} has no move left`, repeated: () => 'The same position came up three times', quiet: () => 'Forty moves each with no jump and no man moved' };
function over() {
  const end = verdict(g); if (!end) return false; const { winner } = end, why = WHY[end.why](SIDES[g.turn]);
  if (winner === null) finish(0, 'DRAW', why); else finish(g.two || winner === g.me ? 1 : -1, g.two ? `${SIDES[winner].toUpperCase()} WINS` : winner === g.me ? 'VICTORY' : 'DEFEAT', `${why}, after ${g.list.length} moves`); return true;
}
function commit(m) {
  const d = views.get(m.from), turn = g.turn, before = g.p.b[m.from]; let from = m.from; sel = hint = null; way = []; g.moves = []; views.delete(m.from);
  m.path.forEach((to, n) => {
    const a = [X(from & 7), Z(from >> 3)], b = [X(to & 7), Z(to >> 3)], cap = m.caps[n];
    step(cap === undefined ? 0.2 : 0.27, k => { const e = k * k * (3 - 2 * k); d.position.set(a[0] + (b[0] - a[0]) * e, Math.sin(k * Math.PI) * (cap === undefined ? 0.18 : 0.95), a[1] + (b[1] - a[1]) * e); }, () => {
      noise(0.05, 0.3, 1500 + n * 300); sound(170 + n * 40, 0.07, 'triangle', 110, 0.2); if (cap === undefined) return; const v = views.get(cap); views.delete(cap); shake = 0.12; sound(330 * 1.19 ** n, 0.12, 'triangle', 330 * 1.19 ** n, 0.12); flying.push({ v, from: v.position.clone(), to: new THREE.Vector3(...trayAt(1 - turn, g.out[1 - turn]++)), t: -0.02 * n });
    }); from = to;
  });
  advance(g, m); views.set(from, d); if (Math.abs(g.p.b[from]) === 2 && Math.abs(before) === 1) step(0.35, k => { d.rotation.y = k * Math.PI * 2; d.position.y = Math.sin(k * Math.PI) * 0.5; if (k > 0.5) crownDisc(d); }, () => { d.rotation.y = 0; crownDisc(d); [660, 880, 1100].forEach((f, i) => setTimeout(() => sound(f, 0.16, 'triangle', f, 0.12), i * 70)); });
  step(0, null, () => { nextTurn(); if (!over()) { keep(); if (g.moves[0].caps.length && mine() && !g.told) { g.told = true; herald('A jump must be taken', 1.8); } } });
}
let flying = [];
// Choosing a move: a piece, then where it lands. Only a jump that forks needs each landing pointed out.
const from = i => g.moves.filter(m => m.from === i), open = () => sel === null ? [] : from(sel).filter(m => way.every((s, n) => m.path[n] === s));
function press(i) {
  if (sel !== null && i !== sel || way.length) {
    const list = open(), ends = list.filter(m => last(m.path) === i), nexts = list.filter(m => m.path[way.length] === i);
    if (ends.length === 1) return commit(ends[0]); if (nexts.length) { way.push(i); const left = open(), done = left.find(m => m.path.length === way.length); if (left.length === 1 || done) commit(done ?? left[0]); else sound(500, 0.05, 'triangle'); return; }
  }
  if (from(i).length) { sel = sel === i ? null : i; way = []; sound(520, 0.05, 'triangle', 640, 0.1); return; }
  const own = g.p.b[i] * sideOf(g.turn) > 0; if (own) herald(g.moves[0]?.caps.length ? 'Another piece must jump' : 'That piece is blocked'); sel = null; way = []; sound(150, 0.09, 'triangle', 110, 0.12);
}
function undo() { const n = undoTo(g); if (n < 0) return void sound(150, 0.09, 'triangle', 110, 0.12); hush(); scenes = []; flying = []; g = replay(g.list.slice(0, n), { two: g.two, level: g.level, me: g.me, told: g.told }); layout(); nextTurn(); if (g.list.length) keep(); else saved.remove_('state'); sound(400, 0.1, 'triangle', 280, 0.12); }
const think = (level, done) => ask({ p: g.p, level, seen: g.seen, seed: 1 + Math.floor(random() * 1e9) }, done);
function askHint() { if (!mine() || scenes.length || waiting || answer) return; think(1, r => { hint = r.move; if (hint) { at = { r: hint.from >> 3, c: hint.from & 7 }; sel = hint.from; way = []; sound(880, 0.1, 'triangle', 990, 0.1); } }); }
function update(dt) {
  runScenes(dt); if (state !== 'playing') return; if (wasPressed('undo')) return undo(); hear(); if (scenes.length || state !== 'playing') return;
  if (!mine()) { if (!waiting && !answer) think(g.level, r => commit(g.moves.find(m => sameMove(m, r.move)) ?? g.moves[0])); return; }
  if (wasPressed('hint')) return askHint(); const s = flipped() ? -1 : 1, dc = (wasPressed('right') ? 1 : 0) - (wasPressed('left') ? 1 : 0), dr = (wasPressed('down') ? 1 : 0) - (wasPressed('up') ? 1 : 0);
  if (dc || dr) { at = { r: clamp(at.r + dr * s, 0, 7), c: clamp(at.c + dc * s, 0, 7) }; sound(300, 0.025, 'triangle', 300, 0.05); }
  const click = wasClicked(0); if (pointerMoved() || click) { const p = pickPlane(0.1); if (p) { board.worldToLocal(p); const c = Math.floor(p.x + 4), r = Math.floor(p.z + 4); if (r >= 0 && c >= 0 && r < 8 && c < 8) { at = { r, c }; if (click) press(r * 8 + c); } } }
  else if (wasPressed('action')) press(at.r * 8 + at.c); else if (wasPressed('cancel')) { sel = null; way = []; }
}
function draw(dt) {
  drawTable(dt); if (state !== 'paused') for (const f of flying) { f.t += dt * 2.2; const k = clamp(f.t, 0, 1), e = 1 - (1 - k) ** 2; f.v.position.lerpVectors(f.from, f.to, e); f.v.position.y += Math.sin(k * Math.PI) * 1.6; f.v.rotation.x = (1 - k) * k * 9; } flying = flying.filter(f => f.t < 1 || (f.v.rotation.x = 0, f.v.position.copy(f.to), false));
  shadows(true); const playing = state === 'playing', idle = playing && mine() && !scenes.length, pulse = 0.5 + 0.5 * Math.sin(clock * 5); music(110, [0, 2, 3, 5, 7, 9, 10], false, playing || state === 'title');
  const froms = idle && sel === null ? [...new Set(g.moves.map(m => m.from))] : sel !== null ? [sel] : []; rings.forEach((m, n) => { m.visible = n < froms.length; if (m.visible) { m.position.set(X(froms[n] & 7), 0.004, Z(froms[n] >> 3)); m.scale.setScalar(sel === null ? 1 : 1.03 + 0.05 * pulse); } });
  const spots = idle ? [...new Set(open().flatMap(m => [m.path[way.length], last(m.path)]))].filter(s => s !== undefined && !way.includes(s)) : []; dots.forEach((m, n) => { m.visible = n < spots.length; if (m.visible) { m.position.set(X(spots[n] & 7), 0.01, Z(spots[n] >> 3)); m.scale.setScalar(hint && last(hint.path) === spots[n] ? 1.5 + 0.5 * pulse : 1); } });
  const m = last(g.list); lastMarks.forEach((k, n) => { k.visible = !!m; if (m) { const i = n ? last(m.path) : m.from; k.position.set(X(i & 7), -0.025, Z(i >> 3)); } });
  squareMark.visible = idle; squareMark.position.x = damp(squareMark.position.x, X(at.c), 30, dt); squareMark.position.z = damp(squareMark.position.z, Z(at.r), 30, dt); if (sel !== null && views.get(sel) && !scenes.length) views.get(sel).position.y = damp(views.get(sel).position.y, 0.18, 18, dt); if (!scenes.length) for (const [i, v] of views) if (i !== sel) v.position.y = damp(v.position.y, 0, 18, dt);
  document.body.classList.toggle('playing', playing); if (heraldTimer > 0 && (heraldTimer -= dt) <= 0) $('herald').classList.remove('show');
  const name = SIDES[g.turn], text = g.two ? `${name} to move` : mine() ? `Your move, ${name.toLowerCase()}` : `${name} is thinking`; if ($('turn').textContent !== text) $('turn').textContent = text; $('turn').dataset.side = g.turn;
  const count = `Red ${12 - g.out[0]} · White ${12 - g.out[1]}`; if ($('count').textContent !== count) $('count').textContent = count; $('foe').textContent = g.two ? 'Two players' : ['Gentle', 'Even', 'Hard'][g.level]; $('tip').textContent = !idle ? '' : way.length || sel !== null ? 'Choose where it lands' : g.moves[0]?.caps.length ? 'You must jump' : 'Choose a piece';
}
