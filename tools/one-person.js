const { open } = require('./three.js');
(async () => {
  const b = await open('chromium');
  for (const width of [390, 1300]) {
    const p = await (await b.newContext({ viewport: { width, height: 900 } })).newPage();
    p.on('pageerror', (e) => console.log('error', e.message));
    await p.goto('http://127.0.0.1:4911/team/');
    await p.waitForSelector('.crew.orbit.set');
    await p.click('.view');
    for (const t of [200, 1200, 1500]) {
      await p.waitForTimeout(t);
      console.log(width, t, JSON.stringify(await p.evaluate(() => [document.querySelector('.crew').className, document.getAnimations().map((a) => [a.playState, a.animationName || a.transitionProperty || a.id, a.effect.target && (a.effect.target.className.baseVal || a.effect.target.className || a.effect.target.tagName), a.effect.pseudoElement, a.effect.getComputedTiming().endTime, a.currentTime])])));
    }
    await p.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/runs/one-${width}.png` });
  }
  await b.close();
})();
