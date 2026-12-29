const { chromium } = require('playwright');
const [base, from, selector, label = ''] = process.argv.slice(2), RATE = +(process.env.CPU || 4);
const wait = (ms) => new Promise((go) => setTimeout(go, ms));
const REC = () => {
  const R = (window.__f = { t: [], long: [], reveal: 0, born: performance.timeOrigin });
  addEventListener('pagereveal', (e) => { R.reveal = performance.now(); R.vt = !!e.viewTransition; if (e.viewTransition) e.viewTransition.finished.then(() => (R.done = performance.now()), () => {}); });
  const tick = () => { R.t.push(performance.now()); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch {}
};
(async () => {
  const browser = await chromium.launch(), context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  await page.addInitScript(REC);
  await page.goto(base + from);
  await wait(2500);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await wait(700);
  const at = await page.evaluate((q) => { const a = document.querySelector(q); a.scrollIntoView({ block: 'center' }); const t = performance.timeOrigin; a.addEventListener('click', () => { sessionStorage.setItem('__t', performance.timeOrigin + performance.now()); }, { capture: true }); return a.href; }, selector);
  await wait(900);
  const box = await page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, selector);
  await page.touchscreen.tap(...box);
  await page.waitForURL(at, { timeout: 15000 }).catch(() => {});
  await wait(2600);
  const r = await page.evaluate(() => ({ ...__f, clicked: +sessionStorage.getItem('__t') - performance.timeOrigin }));
  const t = r.t.filter((x) => x < (r.done || r.reveal + 900) + 200), gaps = t.slice(1).map((x, i) => [Math.round(t[i] - r.clicked), Math.round(x - t[i])]).filter((g) => g[1] > 25);
  console.log(label.padEnd(28), JSON.stringify({ tapToFirstFrame: Math.round(r.reveal - r.clicked), viewTransition: !!r.vt, tapToDone: r.done ? Math.round(r.done - r.clicked) : null, framesInMove: t.filter((x) => x > r.reveal && x < (r.done || 0)).length, late: gaps.map((g) => g.join('+')).join(' '), long: r.long.map((l) => l.join('+')).join(' ') }));
  await browser.close();
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
