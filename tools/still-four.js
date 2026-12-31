const { open } = require('./three.js');
const [out, sizes, engine = 'chromium', lang = ''] = process.argv.slice(2);
(async () => {
  const b = await open(engine), shots = [];
  for (const size of sizes.split(',')) {
    const [w, h] = size.split('x').map(Number), ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }), p = await ctx.newPage();
    await p.goto((process.env.BASE || 'http://127.0.0.1:4820') + '/' + lang); await p.waitForTimeout(500);
    for (const name of ['hero', 'health', 'knowledge', 'opportunity']) {
      await p.evaluate(async (n) => { const e = document.querySelector('.scene.' + n); scrollTo({ top: e.getBoundingClientRect().top + scrollY, behavior: 'instant' }); const i = e.querySelector('.still img'); if (i) { i.loading = 'eager'; await i.decode().catch(() => {}); } }, name);
      await p.mouse.move(5 + Math.random() * 5, 5); await p.waitForTimeout(900);
      shots.push([size + ' ' + name, (await p.screenshot({ type: 'jpeg', quality: 88 })).toString('base64')]);
    }
    await ctx.close();
  }
  const each = +(process.env.EACH || 480), sheet = await b.newPage({ viewport: { width: 4 * (each + 8) + 8, height: 200 } });
  await sheet.setContent(`<body style="margin:8px;background:#444;display:grid;grid-template-columns:repeat(4,${each}px);gap:8px;font:13px Arial;color:#fff">` + shots.map(([n, d]) => `<div>${n}<img style="width:100%;display:block" src="data:image/jpeg;base64,${d}"></div>`).join(''));
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})();
