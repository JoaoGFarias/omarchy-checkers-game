// The end of a game is seen before the words cover it: it lasts a moment, a key skips it, the page follows.
async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const errs = [];
  const out = {};
  const key = (k, c = k) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: c, bubbles: true }));
  };
  addEventListener('error', e => errs.push(e.message));
  const until = async f => {
    for (let i = 0; i < 400 && !f(); i++) await wait(25);
    return !!f();
  };
  const page = () => ['over', 'won'].includes(T.state);
  const shut = () => !document.getElementById('over').classList.contains('show');
  T.opt.two = 1;
  // Each board is one move before its end.
  const boards = {
    gone: { 42: 1, 35: -1 },
    blocked: { 42: 2, 58: 1, 62: 1, 40: -1 },
  };
  for (const [why, men] of Object.entries(boards)) {
    for (const skips of [false, true]) {
      key('n', 'KeyN');
      await until(() => T.state === 'playing');
      T.put(men);
      T.commit(T.g.moves.find(m => (why === 'gone' ? m.caps.length : T.ends(m))));
      const name = `${why} ${skips ? 'skipped' : 'whole'}`;
      out[`${name}: shown`] = (await until(() => T.state === 'ending')) && shut() && T.closing === why;
      if (skips) {
        key(' ', 'Space');
        await wait(100);
        out[`${name}: not at once`] = T.state === 'ending';
        await until(() => T.sinceEnd > 0.65);
        key(' ', 'Space');
      }
      out[`${name}: page`] = (await until(page)) && !shut();
      out[`${name}: time`] = skips ? T.sinceEnd < 2.5 : T.sinceEnd >= 2.9;
    }
  }
  key('n', 'KeyN'); // nobody has taken anything or moved a man for too long: a draw
  await until(() => T.state === 'playing');
  T.put({ 1: -2, 62: 2 });
  T.g.quiet = 79;
  T.commit(T.g.moves[0]);
  out.drawn = (await until(() => T.state === 'ending')) && shut() && T.closing === 'quiet';
  out.drawnPage = (await until(page)) && T.sinceEnd >= 2.1;
  key('n', 'KeyN');
  await until(() => T.state === 'playing');
  out.cameraBack = await until(() => T.near === 0);
  T.end();
  out.resigned = T.state === 'ending' && shut();
  out.resignedPage = await until(page);
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, errs });
}
