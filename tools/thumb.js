const { chromium } = require('playwright');
const [base, w = '390', h = '844', only = ''] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ channel: 'chromium' });
  const run = async (name, path, act) => {
    if (only && !name.includes(only)) return;
    const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(base + path);
    await page.waitForTimeout(2500);
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    const go = async (pts, gap = 16) => { await touch('touchStart', ...pts[0]); for (const p of pts.slice(1)) { await touch('touchMove', ...p); await page.waitForTimeout(gap); } };
    const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
    const state = () => page.evaluate(() => { const g = document.querySelector('.hold>.glass').getBoundingClientRect(), s = document.querySelector('.sun').getBoundingClientRect(); return { at: location.pathname + location.hash, open: document.querySelector('.menu').open, glass: [g.left, g.top, g.width, g.height].map(Math.round), sun: Math.round((s.left + s.right) / 2), sunY: Math.round(s.bottom - 8), on: [...document.querySelectorAll('.scene.on')].map((e) => e.classList[1]).join(), root: document.documentElement.className, y: Math.round(scrollY) }; });
    try { await act({ page, touch, go, line, state, bar: +h - 35 }); } catch (e) { console.log(name, 'ERR', e.message.slice(0, 200)); }
    if (errors.length) console.log(name, errors);
    await ctx.close();
  };
  const log = (n, s) => console.log(n.padEnd(26), JSON.stringify(s));
  await Promise.all([
    run('slide-one', '/', async ({ page, touch, go, line, state, bar }) => {
      log('rest', await state());
      await go(line([34, bar], [70, bar], 8)); log('slide held', await state());
      await touch('touchEnd'); await page.waitForTimeout(900); log('slide +36px let go', await state());
      await go(line([200, bar], [340, bar + 2], 10)); await page.waitForTimeout(150); log('slide to the end, held', await state());
      await touch('touchEnd'); await page.waitForTimeout(900); log('let go at the end', await state());
    }),
    run('tap-stop', '/', async ({ page, touch, state, bar }) => {
      await touch('touchStart', 215, bar); await touch('touchEnd'); await page.waitForTimeout(1500); log('tap on the fourth stop', await state());
      await touch('touchStart', 100, bar); await touch('touchEnd'); await page.waitForTimeout(1500); log('tap on the second stop', await state());
    }),
    run('swipe-on-track', '/', async ({ page, touch, go, line, state, bar }) => {
      await go(line([120, bar], [124, bar - 160], 8)); await touch('touchEnd'); await page.waitForTimeout(1200); log('swipe up on the track', await state());
    }),
    run('pull-menu', '/', async ({ page, touch, go, line, state, bar }) => {
      await go(line([340, bar], [340, bar - 60], 5)); log('pulled 60, held', await state());
      await touch('touchEnd'); await page.waitForTimeout(700); log('let go', await state());
      await go(line([200, bar - 300], [200, bar - 120], 5)); await touch('touchEnd'); await page.waitForTimeout(700); log('flick down on the list', await state());
      await touch('touchStart', 340, bar); await touch('touchEnd'); await page.waitForTimeout(700); log('tap on Menu', await state());
      await touch('touchStart', 340, bar); await touch('touchEnd'); await page.waitForTimeout(700); log('tap again', await state());
    }),
    run('choose', '/', async ({ page, touch, go, line, state, bar }) => {
      await touch('touchStart', 340, bar); await touch('touchEnd'); await page.waitForTimeout(700);
      const rows = await page.evaluate(() => [...document.querySelectorAll('.menu-box>a')].map((a) => [a.textContent, Math.round(a.getBoundingClientRect().top + 25)])); console.log(JSON.stringify(rows));
      const at = (n) => rows.find((r) => r[0].startsWith(n))[1];
      await go(line([120, at('Health')], [140, at('Team')], 14), 24); await page.waitForTimeout(260); log('slid from Health to Team', await state());
      await touch('touchEnd'); await page.waitForTimeout(1500); log('let go on Team', await state());
      await touch('touchStart', 340, bar); await touch('touchEnd'); await page.waitForTimeout(600); log('menu on Team', await state());
      await touch('touchStart', 120, at('Knowledge')); await touch('touchEnd'); await page.waitForTimeout(1500); log('tap on Knowledge', await state());
    }),
    run('pull-choose', '/about/', async ({ page, touch, go, line, state, bar }) => {
      log('about', await state());
      await go(line([330, bar], [330, bar - 90], 8)); await page.waitForTimeout(350); log('pulled, waiting', await state());
      for (const p of line([330, bar - 90], [240, bar - 330], 14)) { await touch('touchMove', ...p); await page.waitForTimeout(20); }
      await page.waitForTimeout(250); log('over a name', await state());
      await touch('touchEnd'); await page.waitForTimeout(1500); log('let go on it', await state());
    }),
    run('side-pill', '/about/', async ({ page, touch, go, line, state, bar }) => {
      await go(line([300, bar], [260, bar], 5)); await touch('touchEnd'); await page.waitForTimeout(700); log('sideways on the pill', await state());
    }),
  ]);
  await browser.close();
})();
