const { open } = require('./three.js'), fs = require('fs');
const [out, sizes = '1440x900,390x844', engine = 'chromium', path = '/team/'] = process.argv.slice(2), base = process.env.BASE || 'http://127.0.0.1:4806', K = +(process.env.K || 1), each = +(process.env.EACH || 900);
(async () => {
  const b = await open(engine), shots = [];
  for (const size of sizes.split(',')) {
    const [w, h] = size.split('x').map(Number), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }), ...(process.env.CALM ? { reducedMotion: 'reduce' } : {}) });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('ERR', size, String(e.stack || e).slice(0, 600)));
    await p.goto(base + path);
    await p.waitForTimeout(+(process.env.WAIT || 1500));
    if (process.env.DO) { await p.evaluate(process.env.DO); await p.waitForTimeout(+(process.env.REST || 1200)); }
    const info = await p.evaluate(() => ({ tall: document.documentElement.scrollHeight, wide: document.documentElement.scrollWidth, inner: innerWidth, crew: document.querySelector('.crew').offsetHeight }));
    console.log(size, JSON.stringify(info));
    await p.evaluate(async () => { for (const c of document.querySelectorAll('.member')) c.classList.add('near'); await Promise.all([...document.images].map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); })); });
    const cut = process.env.CUT ? { clip: { x: 0, y: 0, width: w, height: Math.min(info.tall, +process.env.CUT) } } : {};
    shots.push([size, (await p.screenshot({ fullPage: true, ...cut })).toString('base64'), w]);
    await ctx.close();
  }
  const s = await b.newPage({ viewport: { width: shots.reduce((a, [, , w]) => a + Math.min(each, w * K) + 8, 16), height: 200 } });
  await s.setContent('<body style="margin:8px;background:#667;color:#fff;font:12px Arial;display:flex;gap:8px;align-items:flex-start">' + shots.map(([t, d, w]) => `<div><p style="margin:0 0 2px">${t}</p><img src="data:image/png;base64,${d}" style="width:${Math.min(each, w * K)}px;display:block"></div>`).join('') + '</body>');
  await s.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await s.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 });
  await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
