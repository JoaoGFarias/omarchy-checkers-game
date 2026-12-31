async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const errs = [];
  addEventListener('error', e => errs.push(e.message));
  const key = (k, c) => {
    for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: k, code: c ?? k, bubbles: true }));
  };
  const txt = i => document.getElementById(i).textContent;
  const until = async (f, ms = 9000) => {
    const e = Date.now() + ms;
    while (!f() && Date.now() < e) {
      T.tick(8);
      await wait(15);
    }
    return f();
  };
  const settle = () => {
    for (let i = 0; i < 60 && T.state === 'playing' && T.g; i++) T.tick(10);
  };
  const out = {};
  key('1', 'Digit1');
  await wait(200);
  key(' ', 'Space');
  await wait(300);
  const m0 = T.g.moves[0];
  T.press(m0.from);
  T.press(m0.path[0]);
  out.replied = await until(() => T.g.list.length === 2 && !T.busy);
  out.thread = T.thread;
  key('h', 'KeyH');
  out.hint = await until(() => !T.busy && txt('tip').includes('lands'));
  key('u', 'KeyU');
  await until(() => T.g.list.length === 0);
  out.undo = T.g.list.length === 0 && T.g.turn === 0;
  await wait(200);
  T.press(m0.from);
  T.press(m0.path[0]);
  await until(() => T.g.list.length === 2 && !T.busy);
  out.board = T.g.p.b.join('');
  out.saved = T.g.list.length === 2;
  localStorage.setItem('probe', out.board);
  return JSON.stringify({ ok: !errs.length && out.replied && out.thread && out.hint && out.undo && out.saved, out, errs });
};
