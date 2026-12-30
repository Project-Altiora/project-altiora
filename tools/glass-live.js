const { open } = require('./three.js');
const [out, size = '1440x900', press = 'input[value=scholarship]', path = '/opportunities/', scroll = '1300', crop = '0,0,1440,150'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), [cx, cy, cw, ch] = crop.split(',').map(Number);
const base = process.env.BASE || 'http://127.0.0.1:4806', phone = w < 700, COLS = +(process.env.COLS || (cw > 700 ? 1 : 3)), MANY = +(process.env.MANY || 12), AFTER = +(process.env.AFTER || 1200), K = +(process.env.K || 1), before = (process.env.BEFORE || '').split('|').filter(Boolean);
(async () => {
  const b = await open(process.env.ENGINE || 'chromium'), ctx = await b.newContext({ viewport: { width: w, height: h }, ...(phone && !process.env.ENGINE ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 700)));
  await p.goto(base + path); await p.mouse.move(w / 2, h / 2); await p.mouse.move(w / 2 + 5, h / 2 + 5);
  await p.evaluate(() => document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))); await p.waitForTimeout(3400);
  const act = (s) => p.evaluate((s) => { const el = document.querySelector(s); if (el.localName === 'option') { el.selected = true; el.parentNode.dispatchEvent(new Event('change', { bubbles: true })); } else el.click(); }, s);
  for (const s of before) { await act(s); await p.waitForTimeout(1700); }
  await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), scroll); await p.waitForTimeout(1100);
  const cdp = await ctx.newCDPSession(p), shots = [];
  cdp.on('Page.screencastFrame', (f) => { shots.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 }); await p.waitForTimeout(200);
  const t0 = Date.now(); await act(press); await p.waitForTimeout(AFTER); await cdp.send('Page.stopScreencast');
  const took = shots.map(([t, d]) => [Math.round(t - t0), d]).filter(([t]) => t > -30), pick = [];
  for (let i = 0; i < MANY; i++) { const want = AFTER * i / (MANY - 1), best = took.reduce((a, c) => Math.abs(c[0] - want) < Math.abs(a[0] - want) ? c : a); if (!pick.includes(best)) pick.push(best); }
  const q = await (await b.newContext({ viewport: { width: Math.round(COLS * (cw * K + 6) + 6), height: 100 } })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${cw * K}px);gap:6px">` + pick.map(([t, d]) => `<div>${t} ms<div style="overflow:hidden;width:${cw * K}px;height:${ch * K}px"><img src="data:image/png;base64,${d}" style="display:block;width:${w * K}px;margin:${-cy * K}px 0 0 ${-cx * K}px;image-rendering:auto"></div></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 }); await b.close(); console.log(out, took.length, 'frames');
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
