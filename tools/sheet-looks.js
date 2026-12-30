const { open } = require('./three.js');
const [out, engine = 'chromium', size = '360x640', list = '/ur/opportunities/,/fr/opportunities/,/bn/opportunities/,/ru/opportunities/,/volunteer/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), base = process.env.BASE || 'http://127.0.0.1:4806';
(async () => {
  const b = await open(engine), shots = [];
  for (const path of list.split(',')) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, ...(engine === 'firefox' ? {} : { isMobile: true, hasTouch: true }) }), p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('error', path, e.message));
    await p.goto(base + path); await p.evaluate(() => document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))); await p.waitForFunction(() => document.getElementById('cards').tide); await p.waitForTimeout(1200);
    await p.evaluate(() => scrollTo({ top: scrollY + document.getElementById('found').getBoundingClientRect().top - 200, behavior: 'instant' })); await p.waitForTimeout(700);
    const shot = async (what) => shots.push([path + ' ' + what, (await p.screenshot({ type: 'jpeg', quality: 88 })).toString('base64')]);
    await shot('closed');
    await p.evaluate(() => document.getElementById('filters-toggle').click()); await p.waitForTimeout(260); await shot('+260'); await p.waitForTimeout(1200); await shot('open');
    await p.evaluate(() => { const i = document.querySelector('[name=cost][value=noappfee]'); i.click(); }); await p.waitForTimeout(300); await shot('ticked +300'); await p.waitForTimeout(1300);
    const v = await p.evaluate(() => { const r = (s) => { const e = document.querySelector(s), k = document.createRange(); k.selectNodeContents(e); const b = (s === '#count' ? k : e).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)]; }; return { count: r('#count'), button: r('#filters-toggle'), menu: r('.word'), peek: getComputedStyle(document.querySelector('.finder')).getPropertyValue('--peek'), wide: document.documentElement.scrollWidth - innerWidth }; });
    console.log(path, JSON.stringify(v)); await shot('ticked');
    await p.evaluate(() => document.getElementById('filters-toggle').click()); await p.waitForTimeout(260); await shot('close +260');
    await ctx.close();
  }
  const EACH = 230, COLS = 6, q = await (await b.newContext({ viewport: { width: COLS * (EACH + 6) + 6, height: 100 }, deviceScaleFactor: 1 })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${EACH}px);gap:6px">` + shots.map(([t, d]) => `<div>${t}<img src="data:image/jpeg;base64,${d}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
