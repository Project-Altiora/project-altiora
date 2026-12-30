const three = require('./three.js');
const [engine = 'chromium', size = '1440x900', from = '/team/', press = '.nav > a[href*="programmes"]'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), base = process.env.BASE || 'http://127.0.0.1:4806';
(async () => {
  const browser = await three.open(engine), page = await (await browser.newContext({ viewport: { width, height } })).newPage();
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame; window.log = [];
    window.requestAnimationFrame = (f) => { const who = new Error().stack.split('\n').slice(2, 6).map((l) => l.trim().replace(/https?:\/\/[^/]+\/assets\//, '')).join(' < '); return raf((t) => { window.log.push([performance.now(), who]); f(t); }); };
    const act = (name) => { window.log.push([performance.now(), 'EVENT ' + name]); };
    for (const t of ['transitionrun', 'transitionend', 'animationstart', 'animationend', 'load', 'scroll', 'resize']) addEventListener(t, (e) => act(t + ' ' + (e.target.className || e.target.nodeName) + ' ' + (e.propertyName || e.animationName || '')), true);
  });
  await page.goto(base + from);
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await page.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide);
  await page.waitForTimeout(800);
  const t0 = await page.evaluate((s) => { const a = document.querySelector(s); a.click(); return performance.now(); }, press);
  await page.waitForFunction(() => !altioraPassage.goal && !altioraPassage.moving && altioraPassage.cloud.state === 'off' && altioraPassage.ways.every((w) => w.state === 'off'));
  const t1 = await page.evaluate(() => performance.now());
  await page.waitForTimeout(4500);
  const log = await page.evaluate(() => window.log);
  console.log('arrived after', Math.round(t1 - t0), 'ms');
  let last = '', n = 0, at = 0;
  for (const [t, who] of log.filter(([t]) => t > t1 - 100)) { if (who === last) { n++; at = t; continue; } if (last) console.log(' ' + n + 'x until ' + Math.round(at - t1) + ': ' + last.slice(0, 260)); last = who; n = 1; at = t; }
  console.log(' ' + n + 'x until ' + Math.round(at - t1) + ': ' + last.slice(0, 260));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
