const three = require('./three.js');
const [engine = 'webkit', path = '/ar/team/', y = '260'] = process.argv.slice(2), base = process.env.BASE || 'http://127.0.0.1:4806';
(async () => {
  const browser = await three.open(engine), page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base + path);
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await page.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror); await page.waitForTimeout(1500);
  const tall = () => page.evaluate(() => [scrollY, document.documentElement.scrollHeight, document.documentElement.scrollHeight - innerHeight, JSON.stringify(history.state)].join(' '));
  console.log('at the start', await tall());
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +y); await page.waitForTimeout(600);
  console.log('after the jump', await tall());
  await page.evaluate(() => { window.track = []; const log = (n) => track.push(n + ' y' + Math.round(scrollY) + ' of ' + (document.documentElement.scrollHeight - innerHeight) + ' ' + ['main', '.page-head', '.page-head h1', '.lede', '.crew', '.globe', '.dome', '.view'].map((s) => { const e = document.querySelector(s); if (!e) return s + ' -'; const b = e.getBoundingClientRect(); return s + ' ' + Math.round(b.top + scrollY) + '+' + Math.round(b.height); }).join(', ')); document.addEventListener('leave', () => log('leave')); document.addEventListener('page', () => { log('page'); requestAnimationFrame(() => { log('frame 1'); requestAnimationFrame(() => log('frame 2')); }); setTimeout(() => log('half a second'), 500); }); });
  await page.evaluate(() => document.querySelector('.nav > a[href*="programmes"]').click());
  await page.waitForFunction(() => /programmes/.test(location.pathname) && !altioraPassage.goal && altioraPassage.cloud.state === 'off'); await page.waitForTimeout(400);
  await page.evaluate(() => { setTimeout(() => history.back(), 0); });
  await page.waitForFunction(() => /team/.test(location.pathname) && !altioraPassage.goal && altioraPassage.cloud.state === 'off'); await page.waitForTimeout(900);
  console.log('back', await tall(), JSON.stringify(await page.evaluate(() => track)));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
