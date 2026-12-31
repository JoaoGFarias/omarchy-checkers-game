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
  name: NAME,
  words: WORDS[LANG],
  end: resign,
};
