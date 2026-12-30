const three = require('./three.js');
const base = process.env.BASE || 'http://127.0.0.1:4806', widths = (process.argv[3] || '700,750,764,766,767,768,769,770,772,780,800,820,834,900,960,1024').split(',').map(Number);
(async () => {
  const browser = await three.open(process.argv[2] || 'firefox'), page = await (await browser.newContext({ viewport: { width: 1200, height: 1000 } })).newPage();
  await page.goto(base + '/programmes/financial-digital-literacy/');
  const src = await page.evaluate(() => document.querySelector('.prog-hero .art img').src);
  for (const w of widths) {
    console.log(w, await page.evaluate(async ([src, w]) => {
      const img = new Image(); img.src = src; await img.decode();
      const h = Math.round(w / .75), big = document.createElement('canvas'), one = document.createElement('canvas'), K = 4;
      big.width = w * K; big.height = h * K; big.getContext('2d').drawImage(img, 0, 0, w * K, h * K);
      one.width = w; one.height = h; one.getContext('2d').drawImage(img, 0, 0, w, h);
      const ref = document.createElement('canvas'); ref.width = w; ref.height = h; const g = ref.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, w, h);
      const lum = (c) => { const d = c.getContext('2d').getImageData(0, 0, w, h).data, o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3]; return o; };
      const p = lum(ref), q = lum(one); let xx = 0, xy = 0, yy = 0, dx = 0, dy = 0;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, gx = (p[i + 1] - p[i - 1] + q[i + 1] - q[i - 1]) / 4, gy = (p[i + w] - p[i - w] + q[i + w] - q[i - w]) / 4, d = q[i] - p[i]; xx += gx * gx; xy += gx * gy; yy += gy * gy; dx += gx * d; dy += gy * d; }
      const det = xx * yy - xy * xy; return [-(yy * dx - xy * dy) / det, -(xx * dy - xy * dx) / det].map((v) => v.toFixed(3)).join(' ');
    }, [src, w]));
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
