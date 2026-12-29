const { chromium } = require('playwright');
const [, , url, w, h, press, total = '900'] = process.argv;
(async () => {
  const b = await chromium.launch({ channel: process.env.NOBF ? undefined : 'chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ignoreDefaultArgs: process.env.NOBF ? [] : ['--disable-back-forward-cache'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 700, isMobile: +w < 700, reducedMotion: process.env.CALM ? 'reduce' : null });
  await c.addInitScript(() => {
    const say = (...a) => console.log('@' + Math.round((performance.timeOrigin + performance.now()) * 10 % 1e7) / 10, ...a);
    window.say = say;
    addEventListener('pointerdown', (e) => say('down', e.target.tagName, location.pathname), true);
    addEventListener('click', (e) => say('click', e.target.tagName, e.isTrusted), true);
    addEventListener('pageswap', (e) => { say('swap', !!e.viewTransition); });
    addEventListener('pagereveal', (e) => { say('reveal', location.pathname, !!e.viewTransition, document.readyState, document.querySelectorAll('main *').length); if (e.viewTransition) { e.viewTransition.ready.then(() => { say('ready', document.documentElement.dataset.passage, scrollY); requestAnimationFrame(() => requestAnimationFrame(() => say('second frame'))); }, (x) => say('not ready', x.message)); e.viewTransition.finished.then(() => say('finished', scrollY)); } });
    addEventListener('pageshow', (e) => say('pageshow', e.persisted, scrollY));
  });
  const p = await c.newPage();
  let zero = 0;
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  p.on('console', (m) => { const t = m.text().match(/^@([\d.]+) (.*)/); if (t) { if (/^down/.test(t[2])) zero = +t[1]; console.log(String(Math.round(+t[1] - zero)).padStart(8), t[2]); } else if (m.type() === 'error') console.log('console', m.text()); });
  await p.goto(url); await p.waitForTimeout(1500);
  for (const s of press.split('|')) {
    console.log('---', s);
    if (s === 'BACK') p.goBack().catch(() => {});
    else if (s === 'FORWARD') p.goForward().catch(() => {});
    else if (/^\d+$/.test(s)) await p.waitForTimeout(+s);
    else if (/^@/.test(s)) { const [x, y] = s.slice(1).split(','); await p.mouse.click(+x, +y); }
    else { const l = p.locator(s).first(); await l.scrollIntoViewIfNeeded(); const box = await l.boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(+(process.env.HOVER || 400)); await p.mouse.down(); await p.mouse.up(); }
  }
  await p.waitForTimeout(+total);
  console.log(await p.evaluate(() => [location.pathname, scrollY, document.documentElement.outerHTML.match(/<html[^>]*>/)[0], 'left behind: ' + document.querySelectorAll('.bank,.gauge,.ajar,.passage-frame,[style*="view-transition"]').length, 'stored: ' + (localStorage.length + sessionStorage.length + document.cookie.length)].join(' ')));
  await b.close();
})();
