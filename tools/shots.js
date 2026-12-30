const { open } = require('./three.js');
const [out, engine = 'chromium', ...list] = process.argv.slice(2), base = process.env.BASE || 'http://127.0.0.1:4807', EACH = +(process.env.EACH || 420), COLS = +(process.env.COLS || 4);
(async () => {
  const b = await open(engine), shots = [];
  for (const item of list) {
    const [size, path = '/team/', scroll = '0', act = ''] = item.split('|'), [w, h] = size.split('x').map(Number), ctx = await b.newContext({ viewport: { width: w, height: h }, ...(w < 700 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}), ...(process.env.CALM ? { reducedMotion: 'reduce' } : {}) }), p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('ERR', item, String(e.stack || e).slice(0, 500)));
    await p.goto(base + path); await p.waitForTimeout(600); await p.mouse.move(3, 3);
    await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), scroll); await p.waitForTimeout(1900);
    if (act) { await p.evaluate(act); await p.waitForTimeout(1500); }
    shots.push([item, (await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64')]);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (wide > 0) console.log('WIDE', item, wide);
    await ctx.close();
  }
  const q = await (await b.newContext({ viewport: { width: COLS * (EACH + 6) + 6, height: 100 } })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${EACH}px);gap:6px;align-items:start">` + shots.map(([t, d]) => `<div>${t.replace(/</g, '')}<img src="data:image/jpeg;base64,${d}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 }); await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 700)); process.exit(1); });
