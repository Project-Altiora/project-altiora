const { open } = require('../tools/three.js');
const [size = '390x844', K = '3', base = 'http://127.0.0.1:4803/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const browser = await open('chromium'), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +K, isMobile: w < 700 }), page = await ctx.newPage();
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { const c = g.call(this, k, o); if (/webgl/.test(k) && c && !window.filmgl) { window.filmgl = c; window.times = []; const d = c.drawArrays.bind(c); } return c; }; const raf = window.requestAnimationFrame.bind(window), one = new Uint8Array(4); window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); const c = window.filmgl; if (c && window.watch) { c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, one); window.times.push([performance.now() - a, c.canvas.width, c.canvas.height]); } }); });
  await page.goto(base); await page.waitForTimeout(3500);
  await page.evaluate(() => { window.watch = true; window.times = []; });
  await page.mouse.move(w / 2, h / 2);
  for (let i = 0; i < 3; i++) { await page.keyboard.press('PageDown'); await page.waitForTimeout(3200); }
  const r = await page.evaluate(() => { const v = times.filter((t) => t[0] > 1).map((t) => t[0]).sort((a, b) => a - b), last = times[times.length - 1]; return { n: v.length, half: v[v.length >> 1]?.toFixed(1), p95: v[Math.floor(v.length * .95)]?.toFixed(1), canvas: last && last.slice(1) }; });
  console.log('film', size, 'x' + K, JSON.stringify(r));
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
