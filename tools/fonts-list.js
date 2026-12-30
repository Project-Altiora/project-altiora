const { open } = require('./three.js');
(async () => {
  for (const engine of (process.argv[2] || 'chromium,firefox').split(',')) {
    const b = await open(engine), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
    await p.goto('http://127.0.0.1:4820/team/'); await p.mouse.move(700, 600); await p.mouse.move(709, 605);
    await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide, null, { timeout: 60000 }); await p.waitForTimeout(500);
    const list = () => p.evaluate(() => [...document.fonts].map((f) => [f.family, f.weight, f.stretch, f.unicodeRange.slice(0, 12), f.status].join(' ')));
    console.log(engine, 'before', await list());
    await p.evaluate(() => document.querySelector('.brand').click()); await p.waitForTimeout(2600);
    console.log(engine, 'after', await list());
    await b.close();
  }
})();
