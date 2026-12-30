const { open } = require('./three.js');
const [out, size = '1440x900', press = 'document.querySelectorAll(".profile-link")[5].click()', engine = 'chromium', path = '/team/', scroll = '420'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const base = process.env.BASE || 'http://127.0.0.1:4807', times = (process.env.TIMES || '0,40,90,150,220,300,390,480,580,700,760,900').split(',').map(Number), phone = w < 700, D = +(process.env.DSF || 1), EACH = +(process.env.EACH || (phone ? 230 : 480)), COLS = +(process.env.COLS || (phone ? 6 : 3)), before = (process.env.BEFORE || '').split('|').filter(Boolean);
(async () => {
  const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D, ...(phone && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) })).newPage();
  p.on('pageerror', (e) => console.log('error', String(e.stack || e).slice(0, 700)));
  await p.goto(base + path); await p.mouse.move(w / 2, h / 2); await p.mouse.move(w / 2 + 5, 5);
  await p.waitForFunction(() => window.altioraPerson, null, { timeout: 15000 }); await p.waitForTimeout(1200);
  await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), scroll); await p.waitForTimeout(+(process.env.REST || 1500));
  for (const s of before) { await p.evaluate(s); await p.waitForTimeout(1500); }
  const shot = async () => (await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64'), shots = [['before', await shot()]];
  await p.evaluate(async (press) => {
    const real = window.setTimeout.bind(window), held = [], tracks = new Map();
    let at = 0;
    window.setTimeout = (f, ms = 0, ...a) => (ms > 60 ? held.push([at + ms, () => f(...a)]) : real(f, ms, ...a));
    const take = (when) => { for (const a of document.getAnimations()) if (!tracks.has(a) && a.effect.getComputedTiming().endTime < 1e5) { a.pause(); tracks.set(a, when); } };
    window.__step = async (t) => {
      for (;;) {
        held.sort((x, y) => x[0] - y[0]);
        if (!held.length || held[0][0] > t) break;
        const [when, f] = held.shift();
        at = when; f();
        for (let i = 0; i < 12; i++) await null;
        await new Promise((r) => real(r, 4));
        take(when);
      }
      at = t;
      for (const [a, from] of tracks) if (a.playState !== 'idle') a.currentTime = Math.max(0, Math.min(t - from, a.effect.getComputedTiming().endTime - .01));
    };
    window.__end = () => { window.setTimeout = real; for (const [a] of tracks) if (a.playState === 'paused') a.play(); };
    (0, eval)(press);
    for (let i = 0; i < 12; i++) await null;
    await new Promise((r) => real(r, 30));
    take(0);
  }, press);
  for (const t of times) { await p.evaluate((t) => __step(t), t); await p.waitForTimeout(70); shots.push([t + ' ms', await shot()]); }
  await p.evaluate(() => __step(5000)); await p.evaluate(() => __end()); await p.waitForTimeout(900);
  shots.push(['after', await shot()]);
  console.log(engine, size, JSON.stringify(await p.evaluate(() => ({ open: !!document.querySelector('dialog.profile[open]'), hidden: [...document.querySelectorAll('.avatar')].filter((a) => a.style.visibility).length, wide: document.documentElement.scrollWidth - innerWidth, y: scrollY, hash: location.hash }))));
  for (const f of (process.env.FULL || '').split(',').filter(Boolean)) { const c = shots.find(([t]) => t === f + ' ms' || t === f); if (c) require('fs').writeFileSync(out.replace(/\.jpg$/, '-' + f + '.jpg'), Buffer.from(c[1], 'base64')); }
  const q = await (await b.newContext({ viewport: { width: COLS * (EACH + 6) + 6, height: 100 } })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${EACH}px);gap:6px">` + shots.map(([t, d]) => `<div>${t}<img src="data:image/jpeg;base64,${d}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 900)); process.exit(1); });
