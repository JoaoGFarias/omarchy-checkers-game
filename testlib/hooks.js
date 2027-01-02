window.T = {
  tick(n) {
    for (let i = 0; i < n && state === 'playing'; i++) update(1 / 120);
  },
  get g() {
    return game;
  },
  get state() {
    return state;
  },
  get busy() {
    return scenes.length + (answer ? 1 : 0) + (waiting ? 1 : 0);
  },
  get thread() {
    return !!thread;
  },
  press,
  commit,
  mine,
  core: () => core,
  opt,
  at: () => at,
  set: s => {
    game = s;
    layout();
  },
  replay,
  show,
  calm,
  review,
  get look() {
    return look;
  },
  get sinceEnd() {
    return sinceEnd();
  },
  // A board of our own, Red to move: { square: piece }.
  put(men) {
    game.p = { side: 1, b: Array.from({ length: 64 }, (_, i) => men[i] ?? 0) };
    layout();
    nextTurn();
  },
  ends: move => !core.moves(core.play(game.p, move)).length,
  get closing() {
    return state === 'ending' ? closing?.why : null;
  },
  get near() {
    return near;
  },
  set audio(context) {
    _audio = context;
    _places = null;
    score_.bus = null;
  },
  get muted() {
    return _muted;
  },
  speakers,
  sound,
  noise,
  volumes,
  name: NAME,
  words: WORDS[LANG],
  end: resign,
};
