const three = require('./three.js');
const [engine = 'chromium', size = '390x844', path = '/ar/', cpu = '6', rounds = '4'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number), base = process.env.BASE || 'http://127.0.0.1:4820';
(async () => {
  const browser = await three.open(engine), ctx = await browser.newContext({ viewport: { width, height }, hasTouch: engine !== 'firefox' && width < 700 }), page = await ctx.newPage();
  await page.addInitScript(() => { const raf = window.requestAnimationFrame; window.beat = 0; window.requestAnimationFrame = (f) => raf((t) => { window.beat = performance.now(); f(t); }); });
  if (process.env.SLOW) await page.addInitScript((late) => {
    const P = WebGL2RenderingContext.prototype, { fenceSync, clientWaitSync } = P, born = new WeakMap();
    P.fenceSync = function (...a) { const s = fenceSync.apply(this, a); born.set(s, performance.now()); return s; };
    P.clientWaitSync = function (s, ...a) { return performance.now() - born.get(s) < late ? this.TIMEOUT_EXPIRED : clientWaitSync.call(this, s, ...a); };
  }, +process.env.SLOW);
  await page.goto(base + path, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.altioraStage);
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await page.waitForFunction(() => altioraStage.ready, null, { timeout: 60000 });
  if (engine === 'chromium' && +cpu > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu }); }
  const rest = async () => { for (let i = 0; i < 200; i++) { await page.waitForTimeout(100); if (await page.evaluate(() => altioraStage.motion.v === 0 && performance.now() - beat > 500)) return; } throw new Error('never rests'); };
  const look = () => page.evaluate(() => { const L = altioraHeader.glass.lens && altioraHeader.glass.lens.look; return { night: [...document.querySelectorAll('[data-night]')].map((e) => e.className + ':' + e.textContent.trim().slice(0, 14)), tones: L ? [...L.tones].filter((_, i) => !(i % 16)).map((v) => +v.toFixed(2)).join(' ') : '' }; });
  let bad = 0, n = 0;
  for (let r = 0; r < +rounds; r++) for (const to of [1, 2, 3, 2, 1, 0]) {
    if (process.env.SEEK) { await page.evaluate(async ([x, n]) => { for (let i = 0; i < n; i++) { altioraStage.seek(x); await new Promise((ok) => setTimeout(ok, 50)); } }, [to, +process.env.SEEK]); await page.waitForTimeout(500); }
    else { await page.evaluate((to) => altioraStage.go(to), to); await rest(); }
    const a = await look();
    await page.evaluate(async () => { for (let i = 0; i < 12; i++) { altioraHeader.glass.wake(); await new Promise((ok) => setTimeout(ok, 100)); } });
    if (process.env.SLOW) await page.evaluate(async () => { for (let i = 0; i < 90; i++) { altioraHeader.glass.wake(); await new Promise((ok) => setTimeout(ok, 60)); } });
    if (process.env.SEEK) await page.waitForTimeout(300); else await rest();
    const b = await look();
    n++; if (process.env.SAY) console.log('stage', to, a.tones, a.night.join(','), '->', b.tones, b.night.join(','));
    if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('stale at', to, JSON.stringify(a), '->', JSON.stringify(b)); }
  }
  console.log(engine, size, path, 'cpu', cpu, 'rests', n, 'stale', bad);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
