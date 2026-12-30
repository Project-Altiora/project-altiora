const three = require('./three.js');
(async () => {
  const [names = 'firefox', size = '390x844', path = '/about/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
  for (const name of names.split(',')) {
    const b = await three.open(name), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), p = await c.newPage();
    await p.goto((process.env.BASE || 'http://127.0.0.1:4820') + path);
    await p.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
    await p.waitForFunction(() => window.altioraHeader && altioraHeader.glass.lens && altioraHeader.glass.shown === 1, null, { timeout: 60000 });
    for (const wait of [0, 500, 2000, 4000]) {
      await p.waitForTimeout(wait);
      console.log(name, size, wait, JSON.stringify(await p.evaluate(() => document.getAnimations().map((a) => ({ what: a.animationName || a.transitionProperty, on: (a.effect.target.className || a.effect.target.tagName) + (a.effect.pseudoElement || ''), state: a.playState, pending: a.pending, at: a.currentTime, end: a.effect.getComputedTiming().endTime })))));
    }
    await b.close();
  }
  process.exit();
})();
