const fs = require('fs'), { open } = require('../tools/three.js');
const [engine = 'chromium', size = '390x844', path = '/opportunities/', rate = '4'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const browser = await open(engine), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.K || 2), bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 600)));
  await page.goto('http://127.0.0.1:4803' + path); await page.waitForTimeout(500);
  await page.addScriptTag({ content: fs.readFileSync(__dirname + '/echo.js', 'utf8') + ';window.echo = createEcho();' });
  if (engine === 'chromium' && +rate > 1) { const c = await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: +rate }); }
  const r = await page.evaluate(async (tile) => {
    const out = [], end = Math.min(document.documentElement.scrollHeight, 6000), wide = document.querySelector('header.bar').getBoundingClientRect();
    const box = CSSStyleDeclaration.prototype.getPropertyValue;
    for (let pass = 0; pass < 2; pass++) for (let y = 0; y < end; y += tile) {
      const t = performance.now(); echo.paint(wide.left, y - scrollY, wide.width, tile, 2); out.push([pass, performance.now() - t]);
      if (y % 1024 === 0) await new Promise((r) => setTimeout(r, 30));
    }
    const all = document.querySelectorAll('body *').length;
    const s = (v) => { v = v.sort((a, b) => a - b); return { n: v.length, half: +v[v.length >> 1].toFixed(2), p95: +v[Math.floor(v.length * .95)].toFixed(2), most: +v[v.length - 1].toFixed(2) }; };
    return { all, first: s(out.filter((o) => !o[0]).map((o) => o[1])), again: s(out.filter((o) => o[0]).map((o) => o[1])) };
  }, +(process.env.TILE || 256));
  console.log(engine, size, path, 'x' + rate, 'tile', process.env.TILE || 256, JSON.stringify(r));
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
