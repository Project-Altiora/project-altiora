const { open } = require('../tools/three.js'), mount = require('./mount.js');
const [engine = 'chromium', ...list] = process.argv.slice(2);
(async () => {
  const browser = await open(engine);
  for (const one of list) {
    const [size, path, y] = one.split('@'), [w, h] = size.split('x').map(Number), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 500)));
    await mount(page, 'http://127.0.0.1:4803', path);
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +y); await page.waitForTimeout(700);
    const wide = w > 1020 && h > 500, sel = wide ? '.langs-bar' : '.menu';
    await page.evaluate((sel) => started.menus.open(document.querySelector(sel)), sel); await page.waitForTimeout(1600);
    const words = await page.evaluate((sel) => { const d = document.querySelector(sel), p = d.querySelector('.menu-box, ul'), box = p.getBoundingClientRect(); return [...p.querySelectorAll('a, summary')].filter((e) => e.offsetParent).map((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 14), x: b.left, y: b.top, w: b.width, h: b.height, c: getComputedStyle(e).color }; }).filter((b) => b.y > box.top && b.y + b.h < box.bottom); }, sel);
    await page.addStyleTag({ content: `${sel} :is(.menu-box, ul) *{color:transparent!important;background:none!important;border-color:transparent!important;stroke:transparent!important}` });
    await page.waitForTimeout(200);
    const shot = (await page.screenshot()).toString('base64');
    const worst = await page.evaluate(async ([src, words]) => {
      const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode();
      const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
      const lin = (v) => (v /= 255, v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), L = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
      return words.map((b) => { const m = b.c.match(/[\d.]+/g).map(Number), ink = L(m[0], m[1], m[2]), d = g.getImageData(Math.round(b.x), Math.round(b.y), Math.max(1, Math.round(b.w)), Math.max(1, Math.round(b.h))).data; let low = 99, at = null; for (let n = 0; n < d.length; n += 4) { const l = L(d[n], d[n + 1], d[n + 2]), r = l > ink ? (l + .05) / (ink + .05) : (ink + .05) / (l + .05); if (r < low) { low = r; at = [d[n], d[n + 1], d[n + 2]]; } } return [b.t, +low.toFixed(2), at.join()]; }).sort((a, b) => a[1] - b[1]).slice(0, 4);
    }, [shot, words]);
    console.log(engine, one, 'scroll', await page.evaluate(() => scrollY), JSON.stringify(worst));
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
