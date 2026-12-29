const { chromium } = require('playwright');
const [, , w = '390', h = '664', ...urls] = process.argv;
(async () => {
  const b = await chromium.launch();
  for (const mobile of [true, false]) {
    const c = await b.newContext({ viewport: { width: +w, height: +h }, isMobile: mobile, hasTouch: mobile }), p = await c.newPage();
    for (const u of urls) {
      await p.goto(u); await p.waitForTimeout(500);
      console.log(mobile ? 'mobile' : 'plain ', u.replace(/https?:..[^/]*/, ''), await p.evaluate(() => { const w = document.documentElement.clientWidth, rtl = document.dir === 'rtl'; const out = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (rtl ? r.left < -1 : r.right > w + 1); }).slice(0, 6).map((e) => e.tagName + '.' + (e.className.baseVal ?? e.className) + ' ' + Math.round(e.getBoundingClientRect().left) + '..' + Math.round(e.getBoundingClientRect().right)); return JSON.stringify({ inner: innerWidth, client: w, scroll: document.documentElement.scrollWidth, out }); }));
    }
    await c.close();
  }
  await b.close();
})();
