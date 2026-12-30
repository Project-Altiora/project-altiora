const three = require('./three.js');
const base = process.env.BASE || 'http://127.0.0.1:4806', [from, to, step] = (process.argv[3] || '352,1088,32').split(',').map(Number);
(async () => {
  const browser = await three.open(process.argv[2] || 'firefox'), page = await (await browser.newContext({ viewport: { width: 1200, height: 1000 } })).newPage();
  await page.goto(base + '/programmes/financial-digital-literacy/');
  const src = await page.evaluate(() => document.querySelector('.prog-hero .art img').src);
  const out = [];
  for (let w = from; w <= to; w += step) out.push(w + ':' + await page.evaluate(async ([src, w]) => {
    const h = Math.round(w / .75), img = window.img || (window.img = new Image()); if (!img.src) { img.src = src; await img.decode(); }
    const draw = (x) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); if (x) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(img, 0, 0, 3600, 4800, 0, 0, w, h); } else g.drawImage(img, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
    const at = (d) => { let s = 0, n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = d[(y * w + x) * 4 + 3]; s += a * (x + .5); n += a; } return [s / n / w, n / 255 / w / h]; };
    const [x, n] = at(draw(false)); return (x * w).toFixed(2) + '/' + (x * 1000).toFixed(3) + '/' + n.toFixed(4);
  }, [src, w]));
  console.log(out.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
