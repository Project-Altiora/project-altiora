const three = require('./three.js');
const base = process.env.BASE || 'http://127.0.0.1:4806', path = process.argv[2] || '/ar/team/', css = process.argv[3] || '';
(async () => {
  const browser = await three.open(process.argv[4] || 'webkit'), page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.addInitScript(() => {
    window.rows = [];
    document.addEventListener('page', () => {
      const t0 = performance.now(), say = (n) => { const q = (s) => { const e = document.querySelector(s); if (!e) return '-'; const b = e.getBoundingClientRect(); return Math.round(b.top) + '+' + Math.round(b.height); }; rows.push([n, Math.round(performance.now() - t0), 'y' + scrollY, document.querySelector('.crew') && document.querySelector('.crew').className, 'head ' + q('.page-head'), 'h1 ' + q('h1'), 'crew ' + q('.crew'), 'globe ' + q('.globe'), 'h2 ' + q('.crew h2'), 'face ' + q('.crew .avatar'), 'view ' + q('.view')].join(' ')); };
      say('page'); let n = 0; const loop = () => { say('frame'); if (++n < 14) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
      new MutationObserver((list) => { say('changed ' + [...new Set(list.map((m) => (m.target.className.baseVal || m.target.className || m.target.nodeName) + ':' + m.type + (m.attributeName || '')))].slice(0, 5).join(';')); }).observe(document.querySelector('main'), { subtree: true, childList: true, attributes: true });
      addEventListener('scroll', () => say('scroll event'));
    });
  });
  await page.goto(base + path);
  if (css) await page.evaluate((css) => { const s = document.createElement('style'); s.textContent = css; s.dataset.stay = ''; document.body.append(s); }, css);
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await page.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror); await page.waitForTimeout(1500);
  await page.evaluate(() => scrollTo({ top: 260, behavior: 'instant' })); await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('.nav > a[href*="programmes"]').click());
  await page.waitForFunction(() => /programmes/.test(location.pathname) && !altioraPassage.goal && altioraPassage.cloud.state === 'off'); await page.waitForTimeout(400);
  await page.evaluate(() => { rows.length = 0; setTimeout(() => history.back(), 0); });
  await page.waitForFunction(() => /team/.test(location.pathname) && !altioraPassage.goal && altioraPassage.cloud.state === 'off'); await page.waitForTimeout(900);
  console.log((await page.evaluate(() => rows)).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
