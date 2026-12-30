const three = require('./three.js');
const base = process.env.BASE || 'http://127.0.0.1:4806', path = process.argv[2] || '/ar/team/';
(async () => {
  const browser = await three.open('webkit'), page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.addInitScript(() => {
    window.calls = []; const note = (n, a) => { calls.push([Math.round(performance.now()), Math.round(scrollY), n, a, (new Error().stack || '').split('\n').slice(2, 5).join(' < ').replace(/https?:\/\/[^/]+\/assets\//g, '')].join(' | ')); };
    for (const n of ['scrollTo', 'scrollBy', 'scroll']) { const f = window[n]; window[n] = function (...a) { note(n, JSON.stringify(a)); return f.apply(this, a); }; }
    for (const n of ['scrollIntoView', 'focus']) { const P = n === 'focus' ? HTMLElement.prototype : Element.prototype, f = P[n]; P[n] = function (...a) { note(n, (this.className || this.nodeName) + JSON.stringify(a)); return f.apply(this, a); }; }
    document.addEventListener('page', () => { const all = [...document.querySelectorAll('body *')], at = (e) => { const b = e.getBoundingClientRect(); return [b.top + scrollY, b.left, b.width, b.height]; }, was = new Map(all.map((e) => [e, at(e)])); setTimeout(() => { window.moved = all.filter((e) => e.isConnected && was.get(e)[3] && !e.closest('header')).map((e) => { const a = was.get(e), b = at(e); return [Math.round(b[0] - a[0]), e]; }).filter(([d]) => d && Math.abs(d) < 60).map(([d, e]) => d + ' ' + e.nodeName + '.' + String(e.className.baseVal || e.className) + ' ' + e.textContent.trim().slice(0, 24)); }, 700); });
    addEventListener('scroll', () => { calls.push(Math.round(performance.now()) + ' | event scroll ' + Math.round(scrollY)); });
  });
  await page.goto(base + path); await page.evaluate((css) => { const s = document.createElement('style'); s.textContent = css; s.dataset.stay = ''; document.body.append(s); }, 'header{overflow-anchor:none}');
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await page.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror); await page.waitForTimeout(1500);
  await page.evaluate(() => scrollTo({ top: 260, behavior: 'instant' })); await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('.nav > a[href*="programmes"]').click());
  await page.waitForFunction(() => /programmes/.test(location.pathname) && !altioraPassage.goal && altioraPassage.cloud.state === 'off'); await page.waitForTimeout(400);
  await page.evaluate(() => { calls.length = 0; setTimeout(() => history.back(), 0); });
  await page.waitForFunction(() => /team/.test(location.pathname) && !altioraPassage.goal && altioraPassage.cloud.state === 'off'); await page.waitForTimeout(900);
  console.log(await page.evaluate(() => [CSS.supports('overflow-anchor', 'none'), scrollY, ...calls, '--- moved', ...(window.moved || [])].join('\n')));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
