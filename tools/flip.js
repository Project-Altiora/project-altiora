const { open } = require('./three.js');
const [engine, path, y, size = '1440x900', base = 'http://127.0.0.1:4806', from = '0'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, ...(w < 700 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) })).newPage();
  await p.goto(base + path); await p.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 }))); await p.waitForTimeout(1800);
  await p.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), +from); await p.waitForTimeout(700);
  const log = await p.evaluate((y) => new Promise((ok) => {
    const list = [...document.querySelectorAll('.bar .name,.nav a,.langs-bar summary > *,.dock .place,.dock .word')].filter((e) => e.checkVisibility()), out = [], t0 = performance.now();
    let was = ''; scrollTo({ top: y, behavior: 'instant' });
    const look = () => { const now = list.map((e) => (e.hasAttribute('data-night') || e.closest('[data-night]') ? 'n' : 'd') + getComputedStyle(e).color.match(/\d+/g)[0]).join(' '); if (now !== was) { out.push([Math.round(performance.now() - t0), now]); was = now; } performance.now() - t0 < 3000 ? requestAnimationFrame(look) : ok(out); }; look();
  }), +y);
  for (const l of log) console.log(l.join('  '));
  await b.close();
})();
