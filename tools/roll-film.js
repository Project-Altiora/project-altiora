const { open } = require('./three.js');
const [out, size = '1440x900', scroll = '420', engine = 'chromium', path = '/team/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700;
const base = process.env.BASE || 'http://127.0.0.1:4807', times = (process.env.TIMES || '0,60,130,220,330,460,620,800,1000,1300').split(',').map(Number), EACH = +(process.env.EACH || (phone ? 230 : 480)), COLS = +(process.env.COLS || (phone ? 6 : 3));
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, ...(phone && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('error', String(e.stack || e).slice(0, 700)));
  await p.addInitScript(() => { window.__played = []; Animation.prototype.play = function () { __played.push(this); }; });
  await p.goto(base + path); await p.waitForTimeout(500);
  await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), scroll); await p.waitForTimeout(900);
  const shots = [];
  for (const t of times) { await p.evaluate((t) => { for (const a of __played) a.currentTime = Math.min(t, a.effect.getComputedTiming().endTime - .01); }, t); await p.waitForTimeout(70); shots.push([t + ' ms', (await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64')]); }
  console.log(engine, size, 'played', await p.evaluate(() => __played.length), 'wide', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  const q = await (await b.newContext({ viewport: { width: COLS * (EACH + 6) + 6, height: 100 } })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${EACH}px);gap:6px">` + shots.map(([t, d]) => `<div>${t}<img src="data:image/jpeg;base64,${d}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 900)); process.exit(1); });
