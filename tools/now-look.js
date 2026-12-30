const { open } = require('./three.js'), fs = require('fs');
const [out, engine = 'chromium', size = '1440x900', path = '/opportunities/', words = 'I want to kill myself'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), base = process.env.BASE || 'http://127.0.0.1:4806';
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(engine !== 'firefox' && w < 800 ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage(), shots = [];
  p.on('pageerror', (e) => console.log('error', e.message));
  await p.goto(base + path); await p.waitForTimeout(3200); await p.evaluate(() => document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))); await p.waitForTimeout(600);
  await p.fill('#q', words);
  for (const t of [0, 100, 250, 500, 1200]) { await p.waitForTimeout(t ? t - (shots.length ? shots[shots.length - 1][0] : 0) : 0); shots.push([t, (await p.screenshot({ type: 'jpeg', quality: 85 })).toString('base64')]); }
  await p.evaluate(fs.readFileSync(__dirname + '/../npm/node_modules/axe-core/axe.min.js', 'utf8'));
  for (let i = 0; i < 2; i++) { const r = await p.evaluate(async () => (await axe.run(document, { runOnly: ['color-contrast'] })).violations.flatMap((v) => v.nodes.map((n) => [n.target.join(' '), n.any.map((a) => JSON.stringify(a.data).slice(0, 300) + ' ' + a.relatedNodes.map((x) => x.html.slice(0, 160)).join(' | ')).join(' ; ')]))); console.log(i, JSON.stringify(r, null, 1)); await p.waitForTimeout(1500); }
  console.log(await p.evaluate(() => { const e = document.querySelector('#now .emergency'), c = getComputedStyle(e), r = e.getBoundingClientRect(); return JSON.stringify([c.backgroundColor, c.color, Math.round(r.top), Math.round(r.height), Math.round(r.width), e.closest('main') && [...document.getAnimations()].length]); }));
  const EACH = w > 700 ? 560 : 260, COLS = shots.length, q = await (await b.newContext({ viewport: { width: Math.min(3, COLS) * (EACH + 6) + 6, height: 100 }, deviceScaleFactor: 1 })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${Math.min(3, COLS)},${EACH}px);gap:6px">` + shots.map(([t, d]) => `<div>${t} ms<img src="data:image/jpeg;base64,${d}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
