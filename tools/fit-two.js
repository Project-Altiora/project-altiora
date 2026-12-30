const three = require('./three.js'), fs = require('fs');
const [engine = 'firefox', size = '768x1024', slug = 'financial-digital-literacy', out = '/tmp/claude-0/s/060437587266/scratchpad/runs/fit-two.png', wait = '120'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), base = process.env.BASE || 'http://127.0.0.1:4806';
(async () => {
  const browser = await three.open(engine), page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: +(process.env.DSF || 1) })).newPage();
  await page.goto(base + (process.env.LANG_ ? '/' + process.env.LANG_ : '') + '/programmes/' + slug + '/');
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await page.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror);
  await page.waitForTimeout(900);
  const a = (await page.screenshot()).toString('base64');
  await page.evaluate(async (w) => { await altioraPassage.ways[0].shut(0); await new Promise((r) => setTimeout(r, w)); }, +wait);
  const b = (await page.screenshot()).toString('base64');
  const info = await page.evaluate(() => { const q = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [s, b.x, b.y, b.width, b.height].join(' '); }; return [q('.prog-hero .art'), q('.prog-hero .art img'), q('.d-hall'), q('.d-frame'), q('.d-print'), q('.d-pane'), q('.d-plate')]; });
  await page.setViewportSize({ width: width * 3, height }); await page.setContent(`<body style="margin:0;display:flex"><img id=a src="data:image/png;base64,${a}" width=${width}><img id=b src="data:image/png;base64,${b}" width=${width}><canvas id=c width=${width} height=${height}></canvas>`);
  await page.waitForTimeout(400);
  console.log(JSON.stringify(info), await page.evaluate(() => { const c = document.getElementById('c'), g = c.getContext('2d'), get = (id) => { g.drawImage(document.getElementById(id), 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height); }; const p = get('a'), q = get('b'); let n = 0; for (let i = 0; i < p.data.length; i += 4) { const d = Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2]); if (d > 90) n++; p.data[i] = p.data[i + 1] = p.data[i + 2] = 255 - Math.min(255, d); } g.putImageData(p, 0, 0); return n / (p.data.length / 4); }));
  await page.screenshot({ path: out });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
