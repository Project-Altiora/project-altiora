const fs = require('fs'), { open } = require('../tools/three.js');
const [engine = 'chromium', size = '390x844', path = '/opportunities/', rate = '4', on = '1', seconds = '4'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const browser = await open(engine), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.K || 3), bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 600)));
  if (on === '1') await page.route(/\/glass\.[0-9a-f]+\.js/, (r) => r.abort()); await page.goto('http://127.0.0.1:4803' + path); await page.waitForTimeout(500);
  if (on === '1') {
    await page.addStyleTag({ content: fs.readFileSync(__dirname + '/bar.css', 'utf8') });
    await page.addScriptTag({ content: ['echo', 'lens', 'glass'].map((f) => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8')).join('\n') + `;window.bar = createGlass(document.querySelector('header.bar'), { words: [...document.querySelectorAll('.bar > .brand, .bar > .nav > a, .bar > details > summary')] });` });
    await page.evaluate(() => { window.spent = { paint: [], upload: [], draw: [] }; });
  }
  await page.waitForTimeout(800);
  if (engine === 'chromium' && +rate > 1) { const c = await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: +rate }); }
  const r = await page.evaluate(async ({ seconds, on }) => {
    const B = window.bar, spent = { fill: [], draw: [], tiles: 0 };
    if (on === '1') {
      const L = B.lens, fill = L.fill, draw = L.draw;
      L.fill = (a) => { const t = performance.now(), n = fill(a); if (n) { spent.fill.push(performance.now() - t); spent.tiles += Math.abs(n); } return n; };
      L.draw = (...a) => { const t = performance.now(); draw(...a); spent.draw.push(performance.now() - t); };
    }
    const gaps = [], work = [], end = document.documentElement.scrollHeight - innerHeight;
    let last = 0;
    const start = performance.now();
    await new Promise((done) => {
      const step = (now) => {
        if (last) gaps.push(now - last);
        last = now;
        const t = (now - start) / 1000;
        scrollTo(0, Math.min(end, t * 1400));
        const c = new MessageChannel(); c.port1.onmessage = () => work.push(performance.now() - now); c.port2.postMessage(0);
        t < seconds ? requestAnimationFrame(step) : done();
      };
      requestAnimationFrame(step);
    });
    const s = (v) => { v = [...v].sort((a, b) => a - b); return v.length ? { n: v.length, half: +v[v.length >> 1].toFixed(1), p95: +v[Math.floor(v.length * .95)].toFixed(1), most: +v[v.length - 1].toFixed(1) } : null; };
    return { gaps: s(gaps), late: gaps.filter((g) => g > 25).length, work: s(work), fill: s(spent.fill), draw: s(spent.draw), tiles: spent.tiles };
  }, { seconds: +seconds, on });
  console.log(engine, size, path, 'x' + rate, on === '1' ? 'glass' : 'live', JSON.stringify(r));
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
