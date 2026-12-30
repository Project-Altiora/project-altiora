const { open } = require('./three.js');
(async () => {
  const b = await open('webkit'), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
  await p.goto('http://127.0.0.1:4820/programmes/'); await p.mouse.move(700, 600); await p.mouse.move(709, 605);
  await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide, null, { timeout: 40000 }); await p.waitForTimeout(600);
  const link = '.programme-link[href*="mental"]';
  if (!process.env.COLD) { await p.evaluate((s) => document.querySelector(s).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), link); await p.waitForTimeout(+(process.env.WAIT || 110)); }
  const log = await p.evaluate(async (s) => {
    const d = altioraPassage.ways[0], out = [], a = document.querySelector(s);
    d.cover(a);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (const x of document.querySelector('.door').getAnimations({ subtree: true })) { x.pause(); x.currentTime = 300; }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const c = document.querySelector('.d-print'), r = c.getBoundingClientRect();
    out.push(c.width, c.height, getComputedStyle(c).opacity, [r.left, r.top, r.width, r.height].map(Math.round).join(' '), c.getContext('2d').getImageData(c.width / 2, c.height * .6, 1, 1).data.join(), c.getAnimations().length);
    return out;
  }, link);
  console.log(log.join(' | '));
  await p.screenshot({ path: '/tmp/claude-0/s/060437587266/scratchpad/passage/dw-anim.png' });
  await p.evaluate(() => { for (const x of document.querySelector('.d-print').getAnimations()) x.cancel(); document.querySelector('.d-print').style.transform = 'none'; });
  await p.waitForTimeout(80);
  await p.screenshot({ path: '/tmp/claude-0/s/060437587266/scratchpad/passage/dw-static.png' });
  await b.close();
})();
