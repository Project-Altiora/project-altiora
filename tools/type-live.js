const { open } = require('./three.js');
const [out, words = 'scholarship', gap = '130', size = '1440x900'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), base = process.env.BASE || 'http://127.0.0.1:4806';
(async () => {
  const b = await open('chromium'), ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 700)));
  await p.goto(base + '/opportunities/'); await p.mouse.move(w / 2, h / 2); await p.waitForTimeout(3000); await p.click('#q');
  const cdp = await ctx.newCDPSession(p), shots = [];
  cdp.on('Page.screencastFrame', (f) => { shots.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 1 }); await p.waitForTimeout(200);
  const t0 = Date.now(), hits = [];
  for (const [i, c] of [...words].entries()) { await p.waitForTimeout(Math.max(0, i * +gap - (Date.now() - t0))); hits.push(Date.now() - t0); await p.keyboard.press(c === ' ' ? 'Space' : c); }
  const end = words.length * +gap + 1300; await p.waitForTimeout(Math.max(0, end - (Date.now() - t0))); await cdp.send('Page.stopScreencast');
  const took = shots.map(([t, d]) => [Math.round(t - t0), d]).filter(([t]) => t > -30), pick = [], MANY = 15;
  console.log('keys at', hits.join(' '), '\nframes', took.length, took.map(([t]) => t).join(' '));
  for (let i = 0; i < MANY; i++) { const want = end * i / (MANY - 1), best = took.reduce((a, c) => Math.abs(c[0] - want) < Math.abs(a[0] - want) ? c : a); if (!pick.includes(best)) pick.push(best); }
  const q = await (await b.newContext({ viewport: { width: 5 * 386 + 6, height: 100 } })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(5,380px);gap:6px">` + pick.map(([t, d]) => `<div>${t} ms<img src="data:image/jpeg;base64,${d}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
