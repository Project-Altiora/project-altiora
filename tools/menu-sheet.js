const { open } = require('./three.js');
const [out, engine = 'chromium', size = '390x844', list = '/team/@0,/team/@420,/team/@1500,/opportunities/@0,/opportunities/@700,/programmes/@0,/programmes/@600,/about/@300,/programmes/youth-innovation-entrepreneurship/@200,/help/@0,/start/@900,/privacy/@99999'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), base = process.env.BASE || 'http://127.0.0.1:4806', K = +(process.env.K || .62);
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, ...(w < 700 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage(), shots = [];
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 400)));
  for (const one of list.split(',')) {
    const [path, y] = one.split('@');
    await p.goto('about:blank'); await p.goto(base + path, { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
    await p.waitForFunction(() => window.altioraHeader, null, { timeout: 60000 }); await p.waitForTimeout(500);
    await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), y); await p.waitForTimeout(700);
    await p.evaluate((wide) => { const d = document.querySelector(wide ? '.langs-bar' : '.menu'); (wide ? d.querySelector('summary') : document.querySelector('.menu>summary')).click(); }, w > 1020); await p.waitForTimeout(1500);
    shots.push([one, (await p.screenshot({ type: 'jpeg', quality: 92 })).toString('base64')]);
  }
  const q = await (await b.newContext({ viewport: { width: +(process.env.WIDE || 1520), height: 100 } })).newPage();
  await q.setContent('<body style="margin:4px;font:12px Arial;background:#777;color:#fff;display:flex;flex-wrap:wrap;gap:6px">' + shots.map(([n, s]) => `<div><span>${n}</span><br><img style="width:${w * K}px" src="data:image/jpeg;base64,${s}"></div>`).join(''));
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 90 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
