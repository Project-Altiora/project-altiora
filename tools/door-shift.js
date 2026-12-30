const { open } = require('./three.js'), { execFileSync } = require('child_process');
const S = '/tmp/claude-0/s/060437587266/scratchpad/';
(async () => {
  for (const engine of (process.argv[2] || 'chromium,webkit,firefox').split(',')) {
    const b = await open(engine);
    for (const [w, h, d, path] of [[1440, 789, 2, '/programmes/mental-health-wellbeing/'], [390, 664, 3, '/programmes/mental-health-wellbeing/'], [820, 1180, 2, '/programmes/financial-digital-literacy/'], [1366, 641, 1.5, '/programmes/youth-innovation-entrepreneurship/'], [390, 664, 2, '/ur/programmes/financial-digital-literacy/']]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, ...(w < 900 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
      await p.goto('http://127.0.0.1:4820' + path); await p.mouse.move(w / 2, h * .7); await p.mouse.move(w / 2 + 9, h * .7 + 5);
      await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide, null, { timeout: 30000 }); await p.waitForTimeout(900);
      const r = await p.evaluate(() => { const a = document.querySelector('.prog-hero .art').getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect(); return { x: Math.max(0, a.left), y: innerWidth > 1020 ? bar.bottom + 30 : 80, w: a.width, b: Math.min(a.bottom, innerHeight - (innerWidth > 1020 ? 0 : 110)), art: [a.left, a.top, a.width, a.height].map((v) => +(v * devicePixelRatio).toFixed(3)).join(' ') }; });
      const clip = { x: Math.ceil(r.x), y: Math.ceil(r.y), width: Math.floor(r.w), height: Math.floor(r.b - r.y) };
      await p.screenshot({ path: S + 'runs/sh-a.png', clip });
      await p.evaluate(async () => { const d = altioraPassage.ways[0]; await d.shut(0); }); await p.waitForTimeout(200);
      await p.screenshot({ path: S + 'runs/sh-b.png', clip });
      const box = await p.evaluate(() => { const c = document.querySelector('.d-print').getBoundingClientRect(), im = document.querySelector('.d-print'); return [c.left, c.top, c.width, c.height].map((v) => +(v * devicePixelRatio).toFixed(3)).join(' ') + ' canvas ' + im.width + 'x' + im.height; });
      const out = execFileSync(S + 'venv/bin/python', ['-c', `
from PIL import Image
import numpy as np
a=np.asarray(Image.open('${S}runs/sh-a.png').convert('L')).astype(float); b=np.asarray(Image.open('${S}runs/sh-b.png').convert('L')).astype(float)
best=[]
for dy in range(-3,4):
  for dx in range(-3,4):
    A=a[4:-4,4:-4]; B=b[4+dy:b.shape[0]-4+dy,4+dx:b.shape[1]-4+dx]
    best.append((round(abs(A-B).mean(),2),dx,dy))
best.sort(); print(best[:3])
hh,ww=a.shape
for name,sl in (('top-left',(slice(4,hh//3),slice(4,ww//3))),('bottom-right',(slice(2*hh//3,hh-4),slice(2*ww//3,ww-4)))):
  res=[]
  for dy in range(-3,4):
    for dx in range(-3,4):
      A=a[sl]; B=b[slice(sl[0].start+dy,sl[0].stop+dy),slice(sl[1].start+dx,sl[1].stop+dx)]
      if A.shape==B.shape: res.append((round(abs(A-B).mean(),2),dx,dy))
  res.sort(); print('  ',name,res[:2])
`]).toString().trim();
      console.log(engine, w + 'x' + h + '@' + d, path.slice(0, 24), 'art', r.art, '| print', box, '\n  ', out); await ctx.close();
    }
    await b.close();
  }
})();
