const { chromium } = require('playwright');
const fs = require('fs');
const [out, file] = process.argv.slice(2), jobs = JSON.parse(fs.readFileSync(file, 'utf8')), K = +(process.env.K || .72), COLS = +(process.env.COLS || 5);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), got = [];
  await Promise.all([0, 1, 2].map(async (lane) => {
    for (let i = lane; i < jobs.length; i += 3) {
      const j = { base: 'http://127.0.0.1:4802', w: 390, h: 664, wait: 900, ...jobs[i] }, touch = j.w < 1000;
      const c = await b.newContext({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: j.dsf || 1, hasTouch: touch, isMobile: touch, ...(j.ctx || {}) }), p = await c.newPage(), bad = [];
      p.on('pageerror', (e) => bad.push(String(e)));
      await p.goto(j.base + j.path);
      await p.waitForTimeout(400);
      if (j.film) {
        await p.evaluate(() => dispatchEvent(new Event('pointermove')));
        await p.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
        await p.waitForTimeout(600);
      }
      for (const a of j.acts || []) {
        if (a.click) await p.locator(a.click).first().click(); else if (a.key) await p.keyboard.press(a.key); else if (a.js) await p.evaluate(a.js); else if (a.media) await p.emulateMedia(a.media);
        await p.waitForTimeout(a.wait || 500);
      }
      await p.waitForTimeout(j.wait);
      got[i] = [j.name + (bad.length ? ' ERR ' + bad.join() : ''), (await p.screenshot({ type: 'jpeg', quality: 86 })).toString('base64'), j.w];
      await c.close();
    }
  }));
  const q = await b.newPage({ viewport: { width: +(process.env.WIDE || 1560), height: 100 } });
  await q.setContent('<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + got.map(([l, g, w]) => `<div style="width:${w * K}px">${l}<img src="data:image/jpeg;base64,${g}" style="display:block;width:100%"></div>`).join(''));
  await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 84 });
  await b.close();
})();
