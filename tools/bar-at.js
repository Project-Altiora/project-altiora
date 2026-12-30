const { open } = require('./three.js');
const [out, engine = 'chromium', size = '1440x900', path = '/', ys = '0', mode = ''] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700, base = process.env.BASE || 'http://127.0.0.1:4820';
(async () => {
  const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, ...(mode === 'still' ? { reducedMotion: 'reduce' } : {}), ...(phone && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) })).newPage();
  await p.goto(base + path); await p.mouse.move(w / 2, h / 2); await p.mouse.move(w / 2 + 9, h / 2); await p.waitForFunction(() => document.querySelector('.glassy')); await p.waitForTimeout(900);
  const shots = [], low = phone && !process.env.TOP;
  for (const y of ys.split(',')) {
    await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), y); await p.waitForTimeout(+(process.env.WAIT || 700));
    shots.push([y + ' ' + await p.evaluate(() => [...document.querySelectorAll('.bar .brand, .bar .byline, .nav a, .langs-bar summary > *, .dock .place, .dock .word')].map((e) => (e.hasAttribute('data-night') ? 'N' : 'd')).join('')), (await p.screenshot({ clip: { x: 0, y: low ? h - 100 : 0, width: w, height: 100 } })).toString('base64')]);
  }
  const q = await b.newPage({ viewport: { width: w, height: 122 * shots.length }, deviceScaleFactor: 1 });
  await q.setContent(`<body style="margin:0;background:#333;color:#fff;font:14px sans-serif">${shots.map(([y, d]) => `<div style="height:122px">${y}<img style="width:${w}px;display:block" src="data:image/png;base64,${d}"></div>`).join('')}`);
  await q.waitForTimeout(300); await q.screenshot({ path: out, type: 'jpeg', quality: 92 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 500)); process.exit(1); });
