const { open } = require('./three.js');
const [out, size = '1440x900', from = '700', to = '1300', crop = '0,0,700,150', path = '/opportunities/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), [cx, cy, cw, ch] = crop.split(',').map(Number);
const base = process.env.BASE || 'http://127.0.0.1:4806', phone = w < 700, COLS = +(process.env.COLS || 2), N = +(process.env.N || 12), before = (process.env.BEFORE || '').split('|').filter(Boolean);
(async () => {
  const b = await open(process.env.ENGINE || 'chromium'), ctx = await b.newContext({ viewport: { width: w, height: h }, ...(phone && !process.env.ENGINE ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 700)));
  await p.goto(base + path); await p.mouse.move(w / 2, h / 2); await p.mouse.move(w / 2 + 5, h / 2 + 5); await p.waitForTimeout(3400);
  for (const s of before) { await p.evaluate((s) => document.querySelector(s).click(), s); await p.waitForTimeout(1700); }
  await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), from); await p.waitForTimeout(1300);
  const shots = [];
  for (let i = 0; i < N; i++) { const y = +from + (to - from) * i / (N - 1); await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(90); shots.push([Math.round(y), (await p.screenshot({ clip: { x: cx, y: cy, width: cw, height: ch } })).toString('base64')]); }
  const q = await (await b.newContext({ viewport: { width: COLS * (cw + 6) + 6, height: 100 } })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${cw}px);gap:6px">` + shots.map(([t, d]) => `<div>${t}<img src="data:image/png;base64,${d}" style="display:block"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 90 }); await b.close(); console.log(out);
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
