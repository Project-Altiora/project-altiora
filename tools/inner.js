const { open } = require('./three.js');
const [out, size = '1440x900', paths = '/programmes/,/team/', scrolls = '0,1v', engine = 'chromium'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const each = +(process.env.EACH || 700), cols = +(process.env.COLS || 2), K = +(process.env.K || 1), base = process.env.BASE || 'http://127.0.0.1:4820';
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }), ...(process.env.CALM ? { reducedMotion: 'reduce' } : {}) }), shots = [];
  for (const path of paths.split(',')) {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('ERR', path, String(e).slice(0, 600))); p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|READ-usage/.test(m.text())) console.log('LOG', path, m.text().slice(0, 300)); });
    await p.goto(base + path); await p.waitForTimeout(300);
    if (process.env.DO) await p.evaluate(process.env.DO);
    if (!process.env.PLAIN) await p.evaluate(() => dispatchEvent(new Event('scroll')));
    await p.waitForTimeout(+(process.env.WAIT || 1100));
    for (const y of scrolls.split(',')) { await p.evaluate((y) => scrollTo({ top: y.endsWith('v') ? parseFloat(y) * innerHeight : y === 'end' ? 1e7 : +y, behavior: 'instant' }), y); await p.waitForTimeout(+(process.env.REST || 1100)); shots.push([path + ' ' + y, (await p.screenshot()).toString('base64')]); }
    const info = await p.evaluate(() => ({ tall: document.documentElement.scrollHeight, wide: document.documentElement.scrollWidth, inner: innerWidth, glassy: !!document.querySelector('.glassy') }));
    if (info.wide > info.inner || process.env.SAY) console.log(path, JSON.stringify(info));
    await p.close();
  }
  const sheet = await b.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0 0 2px">${t}</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1200)); process.exit(1); });
