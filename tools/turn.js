const { open } = require('./three.js');
const [out, size = '1440x900', from = '/team/', link = '.nav a[href*="programmes"]', engine = 'chromium', base = 'http://127.0.0.1:4820'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const phone = w < 700, D = +(process.env.DSF || 1), EACH = +(process.env.EACH || (phone ? 230 : 470)), COLS = +(process.env.COLS || (phone ? 7 : 4)), MANY = +(process.env.MANY || 12), AFTER = +(process.env.AFTER || 1900), SECOND = process.env.SECOND, AT = +(process.env.AT || 300);
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D, ...(phone && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 500)));
  p.on('console', (m) => { if (m.type() === 'error' && !/aus5/.test(m.text())) console.log('console', m.text().slice(0, 300)); });
  p.on('framenavigated', (f) => { if (f === p.mainFrame()) console.log('address', f.url()); });
  await p.goto(base + from);
  await p.mouse.move(w / 2, h * .7); await p.mouse.move(w / 2 + 9, h * .7 + 5);
  await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide, null, { timeout: 20000 });
  if (await p.evaluate(() => !!document.querySelector('.film .stage'))) await p.waitForFunction(() => document.querySelector('.drawn') && altioraStage.ready, null, { timeout: 60000 });
  if (process.env.CARDS) { await p.evaluate(() => altioraStage.lift()); await p.waitForFunction(() => altioraStage.motion.x === 4 && document.documentElement.classList.contains('lifted'), null, { timeout: 60000 }); await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), process.env.CARDS); await p.waitForTimeout(700); }
  if (process.env.SCROLL) await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), process.env.SCROLL);
  await p.waitForTimeout(700);
  await p.evaluate(() => { document.__same = true; });
  const cdp = await ctx.newCDPSession(p), shots = [];
  cdp.on('Page.screencastFrame', (f) => { shots.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
  await p.waitForTimeout(200);
  if (!process.env.COLD) { await p.evaluate((s) => document.querySelector(s).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), link); await p.waitForTimeout(110); }
  const t0 = await p.evaluate((s) => { const a = document.querySelector(s); a.click(); return Date.now(); }, link);
  if (SECOND) setTimeout(() => p.evaluate((s) => { if (s === 'back') history.back(); else document.querySelector(s).click(); }, SECOND), AT);
  await p.waitForTimeout(AFTER);
  await cdp.send('Page.stopScreencast');
  console.log('same document', await p.evaluate(() => !!document.__same), await p.evaluate(() => [location.pathname + location.hash, document.title, altioraPassage.cloud.state, (altioraPassage.ways ? altioraPassage.ways.map((w) => w.state).join() : ''), document.activeElement.className, scrollY].join(' | ')), 'frames', shots.length);
  const took = shots.map(([t, d]) => [Math.round(t - t0), d]).filter(([t]) => t > -40), pick = [];
  for (let i = 0; i < MANY; i++) { const from = +(process.env.START || 0), want = from + (AFTER - from) * i / (MANY - 1), best = took.reduce((a, c) => Math.abs(c[0] - want) < Math.abs(a[0] - want) ? c : a); if (!pick.includes(best)) pick.push(best); }
  for (const f of (process.env.FULL || '').split(',').filter(Boolean)) { const c = took.reduce((a, c) => Math.abs(c[0] - f) < Math.abs(a[0] - f) ? c : a); require('fs').writeFileSync(out.replace(/\.jpg$/, '-' + f + '.jpg'), Buffer.from(c[1], 'base64')); console.log('frame', f, 'is', c[0]); }
  const q = await (await b.newContext({ viewport: { width: COLS * (EACH + 6) + 6, height: 100 } })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${EACH}px);gap:6px">` + pick.map(([t, d]) => `<div>${t} ms<img src="data:image/jpeg;base64,${d}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 });
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
