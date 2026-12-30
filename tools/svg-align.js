const three = require('./three.js');
const base = process.env.BASE || 'http://127.0.0.1:4806', widths = (process.argv[3] || '384,416,448,736,768,800,820,832,864,896,960').split(',').map(Number);
(async () => {
  const browser = await three.open(process.argv[2] || 'firefox'), page = await (await browser.newContext({ viewport: { width: 1200, height: 1400 } })).newPage();
  await page.goto(base + '/programmes/financial-digital-literacy/');
  await page.evaluate(async () => {
    const src = document.querySelector('.prog-hero .art img').src, text = await (await fetch(src)).text(), load = async (t) => { const i = new Image(); i.src = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' })); await i.decode(); return i; };
    window.kinds = { now: await load(text), corner: await load(text.replace('<svg ', '<svg preserveAspectRatio="xMinYMin" ')) };
  });
  for (const w of widths) console.log(w, JSON.stringify(await page.evaluate(async (w) => {
    const h = Math.round(w / .75), out = {}, big = document.createElement('canvas'); big.width = 3600; big.height = 4800;
    for (const k in kinds) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(kinds[k], 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; let s = 0, t = 0, n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = d[(y * w + x) * 4 + 3]; s += a * (x + .5); t += a * (y + .5); n += a; } out[k] = [(s / n / w * 1000).toFixed(3), (t / n / h * 1000).toFixed(3)].join(' '); }
    return out;
  }, w)));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
