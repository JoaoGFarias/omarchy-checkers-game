async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const errs = [];
  addEventListener('error', e => errs.push(e.message));
  const key = (k, c) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c ?? k, bubbles: true }));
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
  const ended = () => until(() => ['over', 'won'].includes(T.state)); // the last moment is over, the page is there
  const out = {};
  out.offered = !document.getElementById('resume').hidden;
  key(' ', 'Space');
  await wait(300);
  out.resumed = T.g.p.b.join('') === localStorage.getItem('probe');
  key('Escape', 'Escape');
  await wait(200);
  out.paused = T.state;
  const before = txt('yield');
  key('g', 'KeyG');
  key('g', 'KeyG');
  await wait(450);
  out.asks = T.state === 'paused' && txt('yield') !== before;
  key('g', 'KeyG');
  await ended();
  out.resign = [T.state, txt('over-title'), txt('over-detail')];
  key('n', 'KeyN');
  await wait(300);
  key('Escape', 'Escape');
  await wait(150);
  document.getElementById('yield').click();
  await wait(450);
  document.getElementById('yield').click();
  await ended();
  out.ends = {};
  const t0 = Date.now();
  T.opt.two = 1;
  for (let s = 0; s < 6 && Date.now() - t0 < 14000; s++) {
    key('n', 'KeyN');
    await wait(150);
    let n = 0;
    while (T.state === 'playing' && n++ < 400) {
      if (!T.busy && T.g.moves.length) {
        const m =
          n % 5 === 0 || (s % 2 === 0 && T.g.turn)
            ? T.g.moves[Math.floor(Math.random() * T.g.moves.length)]
            : T.core().think(T.g.p, 0, T.g.seen, n + s * 999).move;
        const before = T.g.list.length;
        T.press(m.from);
        for (const p of m.path) {
          if (T.g.list.length === before) T.press(p);
        }
        if (T.g.list.length === before) errs.push('press failed ' + JSON.stringify(m));
      }
      T.tick(300);
      if (n % 20 === 0) await wait(0);
    }
    await ended();
    const k = txt('over-title') + ': ' + txt('over-detail');
    out.ends[k] = (out.ends[k] ?? 0) + 1;
  }
  return JSON.stringify({
    ok:
      !errs.length &&
      out.offered &&
      out.resumed &&
      out.asks &&
      out.resign[1] === 'YOU RESIGNED' &&
      Object.keys(out.ends).length > 0 &&
      T.state !== 'playing',
    out,
    errs: errs.slice(0, 5),
  });
}
