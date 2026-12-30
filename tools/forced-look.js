const { chromium } = require('playwright');
(async () => {
  const [out, size = '390x844', scheme = 'dark', path = '/about/', js = ''] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, forcedColors: 'active', colorScheme: scheme, reducedMotion: 'reduce' }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('error', e.message)); p.on('request', (r) => /glass|passage|person/.test(r.url()) && console.log('asks for', r.url().split('/').pop()));
  await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + path); await p.waitForTimeout(700);
  await p.mouse.move(100, 100); await p.mouse.move(120, 120); await p.waitForTimeout(800);
  console.log(JSON.stringify(await p.evaluate(() => { const s = document.querySelector('.menu > summary'), r = s && s.getBoundingClientRect(), d = document.querySelector('.dock'); return { forced: matchMedia('(forced-colors: active)').matches, canvas: [...document.querySelectorAll('header canvas, .dock canvas, .cover')].map((x) => x.tagName + '.' + x.className + ' in ' + x.parentNode.className), summary: r && [r.x, r.y, r.width, r.height].map(Math.round), over: r && r.width ? document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2).slice(0, 3).map((e) => e.tagName + '.' + e.className) : null, dock: d && getComputedStyle(d).zIndex + ' ' + getComputedStyle(d).position }; })));
  if (js) { console.log(await p.evaluate(js)); await p.waitForTimeout(600); }
  await p.screenshot({ path: out }); await b.close();
})();
