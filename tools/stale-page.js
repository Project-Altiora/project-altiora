const three = require('./three.js');
const [engine = 'chromium', size = '390x844', path = '/about/', slow = '300'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number), base = process.env.BASE || 'http://127.0.0.1:4820';
(async () => {
  const browser = await three.open(engine), page = await (await browser.newContext({ viewport: { width, height } })).newPage();
  await page.addInitScript((late) => {
    const P = WebGL2RenderingContext.prototype, { fenceSync, clientWaitSync } = P, born = new WeakMap(), raf = window.requestAnimationFrame;
    P.fenceSync = function (...a) { const s = fenceSync.apply(this, a); born.set(s, performance.now()); return s; };
    P.clientWaitSync = function (s, ...a) { return performance.now() - born.get(s) < late ? this.TIMEOUT_EXPIRED : clientWaitSync.call(this, s, ...a); };
    window.beats = 0; window.requestAnimationFrame = (f) => raf((t) => { window.beats++; f(t); });
  }, +slow);
  await page.goto(base + path);
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await page.waitForFunction(() => window.altioraHeader && altioraHeader.glass.shown === 1);
  const look = () => page.evaluate(() => JSON.stringify([[...document.querySelectorAll('header [data-night]')].map((e) => e.textContent.trim().slice(0, 10)), [...altioraHeader.glass.lens.look.tones].filter((_, i) => !(i % 16)).map((v) => +v.toFixed(1))]));
  const far = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  let bad = 0, n = 0, runs = 0;
  for (const v of [0, .2, .45, .7, .95, 1, .6, .97, .3, 1, .1, .99, .5, 1, 0]) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), Math.round(v * far)); await page.waitForTimeout(1200);
    const a = await look();
    runs += await page.evaluate(async () => { const n = beats; await new Promise((ok) => setTimeout(ok, 500)); return beats - n; });
    await page.evaluate(async () => { for (let i = 0; i < 25; i++) { altioraHeader.glass.wake(); await new Promise((ok) => setTimeout(ok, 50)); } }); await page.waitForTimeout(700);
    const b = await look(); n++;
    if (a !== b) { bad++; if (bad < 4) console.log('  outdated at', v, a, '->', b); }
  }
  console.log(engine, size, path, 'answers after', slow, 'ms: places', n, 'outdated', bad, 'frames while resting', runs);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
