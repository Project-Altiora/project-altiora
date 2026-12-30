const { open } = require('./three.js');
const base = process.env.BASE || 'http://127.0.0.1:4807';
(async () => {
  for (const e of (process.env.ENGINES || 'chromium,webkit,firefox').split(',')) {
    const b = await open(e);
    for (const size of (process.env.SIZES || '1021x768,1024x768,1040x768,1100x768,1180x820,1280x800').split(',')) {
      const [w, h] = size.split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h } });
      await p.goto(base + (process.argv[2] || '/about/')); await p.waitForTimeout(500); await p.mouse.move(400, 300); await p.evaluate(() => scrollTo({ top: 300, behavior: 'instant' })); await p.waitForTimeout(1200);
      console.log(e, size, JSON.stringify(await p.evaluate(() => { const c = document.querySelector('.bar canvas.lens'); scrollTo({ left: 200, top: 300, behavior: 'instant' }); return { over: document.documentElement.scrollWidth - innerWidth, moved: scrollX, right: c && Math.round(c.getBoundingClientRect().right), pos: getComputedStyle(document.querySelector('.bar')).position }; })));
      await p.close();
    }
    await b.close();
  }
})();
