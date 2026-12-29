const { chromium } = require('playwright'), fs = require('fs');
const base = process.argv[2], out = process.argv[3], sizes = [[360, 640], [390, 664], [390, 844], [430, 740], [600, 960], [750, 1000], [768, 1024], [820, 1180], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1300]];
const langs = ['', 'zh/', 'hi/', 'es/', 'ar/', 'fr/', 'bn/', 'pt/', 'id/', 'ur/', 'ru/'], got = [], skipped = [];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const jobs = langs.slice();
  await Promise.all([0, 1, 2].map(async () => {
    for (let lang = jobs.shift(); lang !== undefined; lang = jobs.shift()) {
      for (const phone of [true, false]) {
        const mine = sizes.filter(([w]) => (w < 700) === phone), c = await b.newContext({ viewport: { width: mine[0][0], height: mine[0][1] }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone }), p = await c.newPage();
        await c.addInitScript(() => {
          const P = WebGL2RenderingContext.prototype, { getUniformLocation, uniform4f } = P, names = new WeakMap();
          P.getUniformLocation = function (g, n) { const a = getUniformLocation.call(this, g, n); if (a) names.set(a, n); return a; };
          P.uniform4f = function (a, ...v) { if (a && names.get(a) === 'uGlobe') window.globe = v; uniform4f.call(this, a, ...v); };
          P.drawArrays = () => {};
        });
        await p.goto(base + '/' + lang + '#opportunity');
        for (const [w, h] of mine) {
          await p.setViewportSize({ width: w, height: h });
          await p.waitForTimeout(150); if (!(await p.waitForFunction(() => !document.documentElement.classList.contains('film') || (document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene && window.globe), null, { timeout: 9000 }).then(() => p.evaluate(() => document.documentElement.classList.contains('film')), () => false))) { skipped.push(lang + w); continue; } await p.waitForTimeout(250);
          got.push(await p.evaluate(([lang, w, h]) => {
            const S = document.querySelector('.scene').offsetHeight, all = (q) => [...document.querySelectorAll(q)], top = document.querySelector('.page').getBoundingClientRect().top, rtl = document.dir === 'rtl', W = document.documentElement.clientWidth;
            const lines = (q) => all(q).flatMap((box) => { const out = [], walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), range = document.createRange(); for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.trim()) { range.selectNodeContents(n); for (const r of range.getClientRects()) out.push([r.left, r.top + r.height * .16, r.right, r.bottom - r.height * .16]); } return out; });
            const seat = document.querySelector('.stamp').getBoundingClientRect(), img = document.querySelector('.stamp img'), far = matchMedia('(max-width:760px)').matches;
            const pocket = getComputedStyle(document.querySelector('.hold')).position === 'fixed', head = pocket ? 0 : document.querySelector('.bar').getBoundingClientRect().bottom;
            const land = far ? [rtl ? 56 : W - 56, head + 64, 34] : [(seat.left + seat.right) / 2, (seat.top + seat.bottom) / 2 - top, img.offsetWidth / 2];
            return { lang: lang || 'en/', w, h, globe: window.globe.map((v) => v * S / 1080).slice(0, 3), land, top, words: lines('.scene.opportunity .words'), letter: lines('.letter').map(([l, t, r, b]) => [l, t - top, r, b - top]) };
          }, [lang, w, h]));
        }
        await c.close();
      }
    }
  }));
  fs.writeFileSync(out, JSON.stringify(got));
  console.log(got.length, 'skipped', skipped.join(' '));
  await b.close();
})();
