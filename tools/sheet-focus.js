const three = require('./three.js');
(async () => {
  const [names = 'chromium', size = '390x844'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
  for (const name of names.split(',')) for (const calm of [false, true]) {
    const b = await three.open(name), c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: calm ? 'reduce' : 'no-preference' }), p = await c.newPage();
    await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + '/opportunities/'); await p.waitForTimeout(700);
    await p.locator('.filters-toggle').click(); await p.waitForTimeout(900);
    const where = () => p.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { e: (e.id || e.className || e.tagName).slice(0, 40), y: Math.round(scrollY), top: Math.round(r.top), bottom: Math.round(r.bottom), seen: !!at && (e.contains(at) || at.contains(e)), sheet: Math.round(document.querySelector('.finder>div').getBoundingClientRect().top) }; });
    console.log(name, size, calm ? 'calm' : '', 'open', JSON.stringify(await where()));
    await p.evaluate(() => { const f = [...document.querySelectorAll('.filters a,.filters button,.filters input,.filters select')].filter((e) => e.checkVisibility()); f[f.length - 1].focus({ focusVisible: true }); });
    await p.waitForTimeout(300); console.log('  last filter', JSON.stringify(await where()));
    for (let i = 0; i < 7; i++) { await p.keyboard.press('Tab'); await p.waitForTimeout(calm ? 200 : 600); console.log('  tab', i + 1, JSON.stringify(await where())); }
    for (let i = 0; i < 8; i++) { await p.keyboard.press('Shift+Tab'); await p.waitForTimeout(calm ? 200 : 600); } console.log('  back', JSON.stringify(await where()));
    for (const how of ['center', 'nearest', 'start']) { await p.evaluate((how) => { scrollTo({ top: 0, behavior: 'instant' }); }, how); await p.waitForTimeout(200); const r = await p.evaluate(async (how) => { const e = document.querySelectorAll('.opp [data-save]')[2]; e.scrollIntoView({ block: how, behavior: 'instant' }); const a = e.getBoundingClientRect().top; await new Promise((ok) => setTimeout(ok, 300)); return [how, Math.round(a), Math.round(e.getBoundingClientRect().top), Math.round(scrollY)]; }, how); console.log('  into view', JSON.stringify(r)); }
    await b.close();
  }
  process.exit();
})();
