const { open } = require('./three.js');
const [out, size = '1440x900', press = 'input[value=scholarship]', engine = 'chromium', path = '/opportunities/', scroll = '700'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const base = process.env.BASE || 'http://127.0.0.1:4806', times = (process.env.TIMES || '0,60,130,200,280,360,450,550,660,800,950,1100').split(',').map(Number), phone = w < 700, D = +(process.env.DSF || 1), EACH = +(process.env.EACH || (phone ? 230 : 480)), COLS = +(process.env.COLS || (phone ? 6 : 3)), before = (process.env.BEFORE || '').split('|').filter(Boolean);
(async () => {
  const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D, ...(phone && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) })).newPage();
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 700)));
  await p.goto(base + path); await p.mouse.move(w / 2, h / 2); await p.mouse.move(w / 2 + 5, h / 2 + 5);
  await p.evaluate(() => document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true })));
  await p.waitForFunction(() => document.getElementById("cards").tide, null, { timeout: 15000 }); await p.waitForTimeout(2700);
  for (const s of before) { await p.evaluate((s) => document.querySelector(s).click(), s); await p.waitForTimeout(1700); }
  await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), scroll); await p.waitForTimeout(900);
  const shots = [['before', (await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64')]];
  await p.evaluate((s) => { const el = document.querySelector(s); if (el.localName === 'option') { el.selected = true; el.parentNode.dispatchEvent(new Event('change', { bubbles: true })); } else el.click(); window.__a = document.getAnimations().filter((a) => a.playState !== 'finished' && a.effect.getComputedTiming().endTime < 1e5); for (const a of __a) a.pause(); }, press);
  for (const t of times) { await p.evaluate((t) => { for (const a of __a) a.currentTime = Math.min(t, a.effect.getComputedTiming().endTime - .01); }, t); await p.waitForTimeout(90); shots.push([t + ' ms', (await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64')]); }
  console.log(engine, size, 'animations', await p.evaluate(() => __a.length), 'scroll', await p.evaluate(() => scrollY), await p.evaluate(() => document.getElementById('count').textContent), 'wide', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await p.evaluate(() => { for (const a of __a) a.play(); }); await p.waitForTimeout(1500);
  shots.push(['after', (await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64')]);
  console.log('left over', JSON.stringify(await p.evaluate(() => ({ strips: document.querySelectorAll('.swell').length, ghosts: document.querySelectorAll('.ghost').length, afloat: document.querySelectorAll('.afloat,.wet,.damp').length, running: document.getAnimations().filter((a) => a.playState === 'running').length }))));
  for (const f of (process.env.FULL || '').split(',').filter(Boolean)) { const c = shots.find(([t]) => t === f + ' ms'); if (c) require('fs').writeFileSync(out.replace(/\.jpg$/, '-' + f + '.jpg'), Buffer.from(c[1], 'base64')); }
  const q = await (await b.newContext({ viewport: { width: COLS * (EACH + 6) + 6, height: 100 } })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${EACH}px);gap:6px">` + shots.map(([t, d]) => `<div>${t}<img src="data:image/jpeg;base64,${d}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
