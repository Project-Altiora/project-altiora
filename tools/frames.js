const { chromium } = require('playwright');
const [base, size = 'tall', scenario = 'film', label = ''] = process.argv.slice(2);
const SIZE = { tall: [390, 844], wide: [1440, 900] }[size], RATE = +(process.env.CPU || 4), TINY = process.env.TINY !== '0';
const wait = (ms) => new Promise((go) => setTimeout(go, ms));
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
const stats = (t) => {
  const gaps = t.slice(1).map((x, i) => x - t[i]), late = gaps.map((g) => Math.max(0, Math.round(g / 16.667) - 1));
  let run = 0, worst = 0;
  for (const l of late) { run = l; worst = Math.max(worst, run); }
  const missed = late.reduce((a, b) => a + b, 0), all = gaps.length + missed;
  return { frames: gaps.length, missed, onTime: +(100 * (all - missed) / Math.max(1, all)).toFixed(1), worstRun: worst, longest: Math.round(Math.max(0, ...gaps)) };
};
(async () => {
  const browser = await chromium.launch(), touch = size === 'tall';
  const context = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  await page.addInitScript(STUB, TINY);
  const x = Math.round(SIZE[0] * .5), y = Math.round(SIZE[1] * .62);
  const swipe = async (to, ms) => {
    const n = Math.max(2, Math.round(ms / 16));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= n; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - to * i / n }] }); await wait(8); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const push = (d) => (touch ? swipe(160 * d, 120) : cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: 100 * d }));
  const record = async (name, go, ms) => {
    await page.evaluate(() => { __f.t.length = 0; __f.long.length = 0; __f.on = true; });
    await go();
    await wait(ms);
    const r = await page.evaluate(() => { __f.on = false; return { t: __f.t, long: __f.long }; });
    console.log((label + ' ' + name).padEnd(44), JSON.stringify({ ...stats(r.t), longTasks: r.long.length, worstTask: Math.max(0, ...r.long.map((l) => l[1])), ...(process.env.AT ? { late: r.t.slice(1).map((x, i) => [Math.round(r.t[i] - r.t[0]), Math.round(x - r.t[i])]).filter((g) => g[1] > 25).map((g) => g.join('+')).join(' ') } : {}) }));
  };
  if (scenario === 'film') {
    await page.goto(base);
    await page.evaluate(() => { dispatchEvent(new Event('pointermove')); dispatchEvent(new PointerEvent('pointerdown')); });
    await page.waitForFunction(() => document.querySelector('canvas.shown'), null, { timeout: 60000 });
    await wait(6000);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
    await wait(800);
    for (const [n, d] of [['hero > health', 1], ['health > knowledge', 1], ['knowledge > opportunity', 1], ['opportunity > letter', 1], ['letter > opportunity', -1], ['opportunity > knowledge', -1]]) { await record(n, () => push(d), 2600); await wait(500); }
  }
  if (scenario === 'scroll') {
    for (const path of (process.env.PATHS || '/about/,/opportunities/,/team/').split(',')) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await page.goto(base + path);
      await wait(2500);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
      await wait(600);
      await record('scroll ' + path, () => cdp.send('Input.synthesizeScrollGesture', { x, y, yDistance: -1800, speed: 1600, gestureSourceType: touch ? 'touch' : 'mouse' }), 300);
    }
  }
  await browser.close();
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
