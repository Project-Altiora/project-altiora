const { chromium } = require('playwright');
const [base, label] = process.argv.slice(2), wait = (ms) => new Promise((go) => setTimeout(go, ms));
const STUB = (tiny) => {
  const R = (window.__f = { t: [], on: false, long: [] });
  const tick = (t) => { if (R.on) R.t.push(performance.now()); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (R.on) R.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask' }); } catch {}
  if (!tiny) return;
  const f = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
    const g = f.call(this, kind, ...a);
    if (g && /webgl/.test(kind) && !this.__tiny) {
      this.__tiny = true;
      const p = Object.getPrototypeOf(g), v = p.viewport;
      const w = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width'), h = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'height');
      let W = 300, H = 150;
      Object.defineProperty(this, 'width', { get: () => W, set: (x) => { W = x; w.set.call(this, Math.min(48, x)); } });
      Object.defineProperty(this, 'height', { get: () => H, set: (x) => { H = x; h.set.call(this, Math.min(48, x)); } });
      g.viewport = (x, y, a, b) => v.call(g, 0, 0, Math.min(48, a), Math.min(48, b));
      g.scissor = () => {};
    }
    return g;
  };
};
(async () => {
  const browser = await chromium.launch();
  for (const [W, H] of [[390, 844], [1440, 900]]) {
    const touch = W < 700, context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: .5, hasTouch: touch, isMobile: touch });
    const page = await context.newPage(), cdp = await context.newCDPSession(page);
    await page.addInitScript(STUB, true); await page.goto(base + '/#opportunity');
    await page.evaluate(() => { dispatchEvent(new Event('pointermove')); dispatchEvent(new PointerEvent('pointerdown')); });
    await page.waitForFunction(() => document.querySelector('canvas.shown'), null, { timeout: 60000 });
    await wait(5000);
    await page.evaluate(() => { window.__p = []; const el = document.querySelector('.page'); const f = (t) => { requestAnimationFrame(f); setTimeout(() => __p.push([t || performance.now(), el.getBoundingClientRect().top])); }; f(); });
    const x = W / 2, y = H * .6;
    if (touch) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= 7; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 22 * i }] }); await wait(10); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: 100 });
    await wait(2600);
    const p = await page.evaluate(() => __p);
    const moving = p.slice(1).map((r, i) => [r[0], p[i][1] - r[1], r[0] - p[i][0]]).filter((r) => Math.abs(r[1]) > .3);
    const v = moving.filter((r) => r[2] > 12).map((r) => Math.abs(r[1]) / Math.max(16.667, r[2]) * 16.667);
    if (process.env.RAW) console.log(moving.map((r) => Math.round(r[1]) + '/' + Math.round(r[2])).join(' '));
    console.log(label.padEnd(6), `${W}x${H}`, 'letter moves for', Math.round(moving[moving.length - 1][0] - moving[0][0]), 'ms, fastest', Math.round(Math.max(...v)), 'px in one 60 Hz frame');
    await context.close();
  }
  await browser.close();
})();
