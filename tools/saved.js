const { chromium } = require('playwright');
const [base, out, w = '390', h = '664', langs = 'en', n = '3'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), shots = [];
  for (const l of langs.split(',')) {
    const c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: true }), p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERROR', e.message));
    await p.goto(base + '/' + (l === 'en' ? '' : l + '/') + 'opportunities/');
    await p.waitForTimeout(500);
    await p.evaluate((n) => { const s = [...document.querySelectorAll('[data-save]')].slice(0, n), c = [...document.querySelectorAll('[data-compare]')].slice(0, 2); [...s, ...c].forEach((e) => e.click()); document.querySelector('.opp').scrollIntoView(); }, +n);
    await p.waitForTimeout(900);
    shots.push((await p.screenshot()).toString('base64'));
    if (await p.locator('#tray-open').isVisible()) { await p.tap('#tray-open'); await p.waitForTimeout(700); shots.push((await p.screenshot()).toString('base64')); }
    console.log(l, await p.evaluate(() => { const t = document.querySelector('#tray').getBoundingClientRect(); return [Math.round(t.top), Math.round(t.height), innerHeight - Math.round(t.bottom)].join(' '); }));
    await c.close();
  }
  const page = await b.newPage({ viewport: { width: shots.length * (+w + 8) + 8, height: +h + 8 } });
  await page.setContent('<body style="margin:4px;background:#222;display:flex;gap:8px">' + shots.map((s) => `<img src="data:image/png;base64,${s}">`).join(''));
  await page.screenshot({ path: out, type: 'jpeg', quality: 85 });
  await b.close();
})();
