const { open } = require('./three.js');
const [engine = 'chromium', base = 'http://127.0.0.1:4820/'] = process.argv.slice(2), LANGS = ['', 'zh/', 'hi/', 'es/', 'ar/', 'fr/', 'bn/', 'pt/', 'id/', 'ur/', 'ru/'];
(async () => {
  const b = await open(engine);
  for (const [w, h] of (process.env.SIZES || "1021x768,1100x800,1280x720,1440x900,1920x1080,390x844,360x640,320x568,844x390").split(",").map((s) => s.split("x").map(Number))) {
    const out = [];
    for (const l of LANGS) {
      const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
      await p.route(/engraving|film|\.avif|\.webp/, (r) => r.abort());
      await p.goto(base + l + '#knowledge'); await p.waitForFunction(() => document.querySelector('.nav .here')); await p.waitForTimeout(350);
      out.push(await p.evaluate(() => {
        const q = (s) => document.querySelector(s), r = (e) => { const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()].filter((x) => x.width); }, y = q('.byline'), lines = r(y), all = [Math.min(...lines.map((x) => x.left)), Math.min(...lines.map((x) => x.top)), Math.max(...lines.map((x) => x.right)), Math.max(...lines.map((x) => x.bottom))];
        const nav = q('.nav').getBoundingClientRect(), brand = q('.brand').getBoundingClientRect(), rtl = document.documentElement.dir === 'rtl', bar = q('.bar').getBoundingClientRect(), head = { top: 92 };
        const wide = nav.width > 0, gapNav = wide ? (rtl ? all[0] - nav.right : nav.left - all[2]) : (rtl ? all[0] : innerWidth - all[2]), gapBrand = wide ? (rtl ? brand.left - all[2] : all[0] - brand.right) : head.top - all[3];
        return { lines: new Set(lines.map((x) => Math.round(x.top))).size, gapNav: Math.round(gapNav), gapBrand: Math.round(gapBrand), over: Math.round(Math.max(bar.top - all[1], wide ? all[3] - bar.bottom : 0)), size: parseFloat(getComputedStyle(y).fontSize), seen: getComputedStyle(y).visibility };
      }));
      await p.context().close();
    }
    console.log(`${w}x${h}`, 'size', out[0].size, out.map((o, i) => `${LANGS[i].slice(0, 2) || 'en'}:${o.lines}l nav${o.gapNav} ${w > 1020 && h > 500 ? 'brand' : 'head'}${o.gapBrand}${o.over > 0 ? ' OVER' + o.over : ''}${o.seen === 'visible' ? '' : ' HIDDEN'}`).join(' | '));
  }
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 500)); process.exit(1); });
