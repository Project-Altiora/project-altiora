const fs = require('fs'), { open } = require('../tools/three.js');
const [size = '390x844', path = '/opportunities/@1010', rate = '4'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), [p, y = '0'] = path.split('@');
(async () => {
  const browser = await open('chromium'), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, bypassCSP: true, isMobile: w < 700 }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 700)));
  await page.route(/\/glass\.[0-9a-f]+\.js/, (r) => r.abort());
  await page.goto('http://127.0.0.1:4803' + p); await page.waitForTimeout(500);
  await page.addStyleTag({ content: fs.readFileSync(__dirname + '/bar.css', 'utf8') });
  const src = fs.readFileSync(__dirname + '/menu.js', 'utf8'), a = src.indexOf("join('\\n') + `;") + 14, b = src.indexOf("`", a);
  await page.addScriptTag({ content: ['echo', 'lens', 'glass'].map((f) => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8')).join('\n') + src.slice(a, b) });
  await page.evaluate((y) => scrollTo(0, y), +y); await page.waitForTimeout(2500);
  const c = await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: +rate });
  const r = await page.evaluate(async () => {
    const raf = window.requestAnimationFrame.bind(window), work = [];
    window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); work.push(+(performance.now() - a).toFixed(1)); });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    openMenu(); await wait(900); const opening = work.splice(0); closeMenu(); await wait(600); return { opening, closing: work };
  });
  console.log(size, 'x' + rate, JSON.stringify(r));
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
