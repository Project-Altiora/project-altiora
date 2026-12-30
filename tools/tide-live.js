const { open } = require('./three.js');
const [out, size = '1440x900', press = 'input[value=scholarship]', path = '/opportunities/', scroll = '700'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const base = process.env.BASE || 'http://127.0.0.1:4806', phone = w < 700, EACH = +(process.env.EACH || (phone ? 230 : 480)), COLS = +(process.env.COLS || (phone ? 6 : 3)), MANY = +(process.env.MANY || 12), AFTER = +(process.env.AFTER || 1200), before = (process.env.BEFORE || '').split('|').filter(Boolean), more = (process.env.MORE || '').split('|').filter(Boolean).map((s) => s.split('@'));
(async () => {
  const b = await open('chromium'), ctx = await b.newContext({ viewport: { width: w, height: h }, ...(phone ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 700)));
  await p.goto(base + path); await p.mouse.move(w / 2, h / 2); await p.mouse.move(w / 2 + 5, h / 2 + 5);
  await p.evaluate(() => document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true })));
  await p.waitForFunction(() => document.getElementById("cards").tide, null, { timeout: 15000 }); await p.waitForTimeout(2700);
  const act = (s) => p.evaluate((s) => { if (s.startsWith('type:')) { const q = document.querySelector('[name=q]'); q.value = s.slice(5); q.dispatchEvent(new Event('input', { bubbles: true })); return; } if (s.startsWith('scroll:')) { scrollTo({ top: +s.slice(7), behavior: 'instant' }); return; } const el = document.querySelector(s); if (el.localName === 'option') { el.selected = true; el.parentNode.dispatchEvent(new Event('change', { bubbles: true })); } else el.click(); }, s);
  for (const s of before) { await act(s); await p.waitForTimeout(1700); }
  await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), scroll); await p.waitForTimeout(900);
  const cdp = await ctx.newCDPSession(p), shots = [];
  cdp.on('Page.screencastFrame', (f) => { shots.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 }); await p.waitForTimeout(200);
  const t0 = Date.now(); await act(press); for (const [s, at] of more) { await p.waitForTimeout(Math.max(0, +at - (Date.now() - t0))); await act(s); }
  await p.waitForTimeout(Math.max(0, AFTER - (Date.now() - t0))); await cdp.send('Page.stopScreencast');
  const took = shots.map(([t, d]) => [Math.round(t - t0), d]).filter(([t]) => t > -30), pick = [];
  console.log('frames', took.length, 'at', took.map(([t]) => t).join(' '), '|', await p.evaluate(() => document.getElementById('count').textContent + ' ' + [document.querySelectorAll('.swell').length, document.querySelectorAll('.ghost').length, document.querySelectorAll('.afloat,.wet,.damp').length].join()));
  for (let i = 0; i < MANY; i++) { const want = AFTER * i / (MANY - 1), best = took.reduce((a, c) => Math.abs(c[0] - want) < Math.abs(a[0] - want) ? c : a); if (!pick.includes(best)) pick.push(best); }
  for (const f of (process.env.FULL || '').split(',').filter(Boolean)) { const c = took.reduce((a, c) => Math.abs(c[0] - f) < Math.abs(a[0] - f) ? c : a); require('fs').writeFileSync(out.replace(/\.jpg$/, '-' + f + '.jpg'), Buffer.from(c[1], 'base64')); }
  const q = await (await b.newContext({ viewport: { width: COLS * (EACH + 6) + 6, height: 100 } })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${EACH}px);gap:6px">` + pick.map(([t, d]) => `<div>${t} ms<img src="data:image/jpeg;base64,${d}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
