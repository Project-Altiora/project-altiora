const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const forced of ['active', 'none']) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, forcedColors: forced, colorScheme: 'dark', reducedMotion: 'reduce' }), p = await c.newPage();
    const see = (what) => p.evaluate((what) => { const s = document.querySelector('.menu > summary'), r = s.getBoundingClientRect(); return what + ' y=' + Math.round(scrollY) + '/' + Math.round(document.documentElement.scrollHeight - innerHeight) + ' summary ' + [r.x, r.y, r.width, r.height].map(Math.round) + ' over it: ' + document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2).slice(0, 3).map((e) => e.tagName + '.' + e.className).join(' > ') + ' | slim ' + document.querySelector('.dock').className + ' ' + document.querySelector('.bar').className; }, what);
    await p.goto('http://127.0.0.1:4806/about/'); await p.waitForTimeout(600); console.log(forced, await see('top'));
    await p.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' })); await p.waitForTimeout(600); console.log(forced, await see('end'));
    await p.goto('http://127.0.0.1:4806/about/'); await p.waitForTimeout(100); console.log(forced, await see('again')); await p.waitForTimeout(900); console.log(forced, await see('again, later'));
    await p.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/runs/foot-${forced}.png` });
    await c.close();
  }
  await b.close();
})();
