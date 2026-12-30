const { open } = require('./three.js');
(async () => {
  const b = await open(process.argv[3] || 'chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.mouse.move(300, 300); await p.mouse.move(310, 300); await p.waitForTimeout(1200);
  const s = p.locator('.opp button[data-save]').first(); await s.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(400); await s.click(); await p.waitForTimeout(1200);
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(900);
  console.log(await p.evaluate(() => { const t = document.querySelector('.tray'), b = t.getBoundingClientRect(), f = document.querySelector('.finder').getBoundingClientRect(); return JSON.stringify({ tray: [b.x, b.y, b.width, b.height], cls: t.className, finder: [f.top, f.bottom], shown: t.style.cssText, txt: getComputedStyle(document.querySelector('#tray-text')).color, night: document.querySelector('#tray-text').hasAttribute('data-night'), at: document.elementFromPoint(b.x + 60, b.y + b.height / 2)?.outerHTML.slice(0, 120) }); }));
  await p.screenshot({ path: process.argv[2] }); await b.close();
})();
