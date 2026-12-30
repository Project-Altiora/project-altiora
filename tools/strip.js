const { open } = require('./three.js');
const [url, out, size = '1440x900', xs = '0,1,2,3,4', engine = 'chromium'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), D = +(process.env.DSF || 1), EACH = +(process.env.EACH || 700), COLS = +(process.env.COLS || 3);
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D, ...(process.env.CALM ? { reducedMotion: 'reduce' } : {}) }), p = await ctx.newPage(), got = [];
  p.on('pageerror', (e) => console.log('error', String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
  await p.goto(url.startsWith('http') ? url : `http://127.0.0.1:4900/designs/${url}/`);
  await p.waitForFunction(() => window.__ready === true && !!window.__seek, null, { timeout: 90000 });
  if (process.env.DIR_) await p.evaluate((d) => { document.documentElement.dir = d; }, process.env.DIR_);
  for (const x of xs.split(',')) {
    const [at, t = 60] = x.split('@').map(Number);
    await p.evaluate(([x, t]) => window.__seek(x, 0, t), [at, t]);
    await p.waitForTimeout(engine === 'webkit' ? 200 : 90);
    got.push({ x, src: 'data:image/jpeg;base64,' + (await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64') });
  }
  await ctx.close();
  const q = await b.newPage({ viewport: { width: COLS * (EACH + 6) + 6, height: 100 } });
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${EACH}px);gap:6px">` + got.map((g) => `<div>${g.x}<img src="${g.src}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 });
  await b.close();
})();
