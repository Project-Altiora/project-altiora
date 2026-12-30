const { open } = require('./three.js'), { execFileSync } = require('child_process');
const S = '/tmp/claude-0/s/060437587266/scratchpad/';
(async () => {
  for (const engine of (process.argv[2] || 'chromium,webkit,firefox').split(',')) {
    const b = await open(engine);
    for (const [w, h, d, path] of [[1440, 900, 1, '/programmes/global-health-literacy/'], [1440, 789, 2, '/programmes/mental-health-wellbeing/'], [390, 664, 3, '/programmes/mental-health-wellbeing/'], [820, 1180, 2, '/programmes/financial-digital-literacy/'], [1366, 641, 1.5, '/programmes/youth-innovation-entrepreneurship/'], [1440, 900, 1, '/ar/programmes/global-health-literacy/'], [390, 664, 2, '/ur/programmes/financial-digital-literacy/']]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, ...(w < 900 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
      p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 400)));
      await p.goto('http://127.0.0.1:4820' + path); await p.mouse.move(w / 2, h * .7); await p.mouse.move(w / 2 + 9, h * .7 + 5);
      await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide, null, { timeout: 30000 }); await p.waitForTimeout(900);
      const r = await p.evaluate(() => { const a = document.querySelector('.prog-hero .art').getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect(); return { x: Math.max(0, a.left), y: innerWidth > 1020 ? bar.bottom + 30 : 80, w: a.width, b: Math.min(a.bottom, innerHeight - (innerWidth > 1020 ? 0 : 110)) }; });
      const clip = { x: Math.ceil(r.x), y: Math.ceil(r.y), width: Math.floor(r.w), height: Math.floor(r.b - r.y) };
      await p.screenshot({ path: S + 'runs/fit-a.png', clip });
      await p.evaluate(async () => { const d = altioraPassage.ways[0]; await d.shut(0); }); await p.waitForTimeout(200);
      await p.screenshot({ path: S + 'runs/fit-b.png', clip });
      const out = execFileSync(S + 'venv/bin/python', ['-c', `
from PIL import Image, ImageChops
import numpy as np
a=Image.open('${S}runs/fit-a.png').convert('RGB'); b=Image.open('${S}runs/fit-b.png').convert('RGB')
d=np.asarray(ImageChops.difference(a,b)).max(axis=2); print('mean %.2f, more than 40: %.2f%%, most %d' % (d.mean(), (d>40).mean()*100, d.max()), a.size)
Image.fromarray(d.astype('uint8')).save('${S}runs/fit-${engine}-${w}-${path.split('/').filter(Boolean).join('-')}.png')`]).toString().trim();
      console.log(engine, w + 'x' + h + '@' + d, path, out); await ctx.close();
    }
    await b.close();
  }
})();
