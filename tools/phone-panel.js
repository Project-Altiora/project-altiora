const { open } = require('./three.js');
const [out, engine = 'chromium', size = '390x844', path = '/opportunities/', steps = 'tap:#filters-toggle|tap:input[value=scholarship]|tap:#filters-toggle|scroll:300'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, ...(engine === 'firefox' ? {} : { isMobile: true, hasTouch: true }) })).newPage(), shots = [];
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 700)));
  const note = async (name) => { const at = await p.evaluate(() => ({ y: Math.round(scrollY), toggle: Math.round(document.getElementById('filters-toggle').getBoundingClientRect().top), form: Math.round(document.getElementById('filters').getBoundingClientRect().top), formHigh: document.getElementById('filters').offsetHeight, found: Math.round(document.getElementById('found').getBoundingClientRect().top), count: document.getElementById('count').textContent })); console.log(engine, name, JSON.stringify(at)); shots.push([name + ' y=' + at.y, (await p.screenshot({ type: 'jpeg', quality: 88 })).toString('base64')]); };
  await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + path); await p.waitForTimeout(1200); await p.evaluate(() => document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))); await p.waitForTimeout(1500);
  await p.evaluate(() => { const r = document.getElementById('found').getBoundingClientRect(); scrollTo({ top: scrollY + r.top - innerHeight * .45, behavior: 'instant' }); }); await p.waitForTimeout(500);
  await note('start');
  for (const s of steps.split('|')) { const [what, ...rest] = s.split(':'), arg = rest.join(':');
    if (what === 'scroll') await p.evaluate((y) => scrollBy({ top: +y, behavior: 'instant' }), arg);
    else if (what === 'touch') { const [x, y, hit] = await p.evaluate((q) => { const e = document.querySelector(q), r = (e.closest('label') || e).getBoundingClientRect(), x = r.left + Math.min(40, r.width / 2), y = r.top + r.height / 2, h = document.elementFromPoint(x, y); return [x, y, h ? h.localName + '.' + h.className + '#' + h.id : 'nothing']; }, arg); console.log('  finger on', hit); if (engine === 'firefox') await p.mouse.click(x, y); else await p.touchscreen.tap(x, y); }
    else await p.evaluate((q) => document.querySelector(q).click(), arg);
    await p.waitForTimeout(+(process.env.SOON || 60)); await note(s + ' at once'); await p.waitForTimeout(1500); await note(s); }
  const q = await (await b.newContext({ viewport: { width: 7 * 236 + 6, height: 100 } })).newPage();
  await q.setContent('<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(7,230px);gap:6px">' + shots.map(([t, d]) => `<div>${t}<img src="data:image/jpeg;base64,${d}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
