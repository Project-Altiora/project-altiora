const three = require('./three.js');
const base = process.env.BASE || 'http://127.0.0.1:4806', widths = (process.argv[3] || '384,448,768,800,820').split(',').map(Number);
(async () => {
  const browser = await three.open(process.argv[2] || 'firefox'), page = await (await browser.newContext({ viewport: { width: 1200, height: 1400 } })).newPage();
  await page.goto(base + '/programmes/financial-digital-literacy/');
  const src = await page.evaluate(() => document.querySelector('.prog-hero .art img').src);
  for (const w of widths) console.log(w, JSON.stringify(await page.evaluate(async ([src, w]) => {
    const h = Math.round(w / .75), img = window.img || (window.img = new Image()); if (!img.src) { img.src = src; await img.decode(); }
    const at = (d) => { let s = 0, t = 0, n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = d[(y * w + x) * 4 + 3]; s += a * (x + .5); t += a * (y + .5); n += a; } return [(s / n / w * 1000).toFixed(3), (t / n / h * 1000).toFixed(3)].join(' '); };
    const run = async (f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), t = performance.now(); await f(g); const d = g.getImageData(0, 0, w, h).data; return at(d) + ' ' + Math.round(performance.now() - t) + 'ms'; };
    return {
      plain: await run((g) => g.drawImage(img, 0, 0, w, h)),
      scale: await run((g) => { g.scale(w / img.naturalWidth, h / img.naturalHeight); g.drawImage(img, 0, 0); }),
      nine: await run((g) => g.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 0, 0, w, h)),
      wider: await run((g) => g.drawImage(img, 0, 0, w + .01, h + .01)),
      nudge: await run((g) => g.drawImage(img, .001, 0, w, h)),
      turned: await run((g) => { g.rotate(1e-7); g.drawImage(img, 0, 0, w, h); }),
      bitmap: await run(async (g) => { g.drawImage(await createImageBitmap(img, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }), 0, 0); }),
    };
  }, [src, w])));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
