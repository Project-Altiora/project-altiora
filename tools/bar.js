const { chromium } = require('playwright');
const [, , base, out, paths = '/programmes/,/team/,/start/,/about/', w = '1440', h = '900', at = '0,60,400,900', dsf = '1', crop = '130', lang = ''] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dsf, reducedMotion: process.env.CALM ? 'reduce' : null, javaScriptEnabled: !process.env.NOJS }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  let n = 0;
  for (const path of paths.split(',')) {
    await p.goto(base + path); await p.waitForTimeout(900);
    for (const y of at.split(',')) {
      if (!process.env.NOJS) await p.evaluate((v) => (v === 'end' ? scrollTo(0, 1e6) : scrollTo(0, +v)), y); await p.waitForTimeout(700);
      await p.screenshot({ path: `${out}-${n++}.png`, clip: { x: 0, y: 0, width: +w, height: +crop } });
      if (process.env.NOJS) break;
    }
  }
  await b.close();
  require('child_process').execFileSync(process.env.PY || 'python3', ['-c', `
from PIL import Image
import sys
o,n=sys.argv[1],int(sys.argv[2])
ims=[Image.open(f'{o}-{i}.png').convert('RGB') for i in range(n)]
w,h=ims[0].size
im=Image.new('RGB',(w,n*(h+6)),(255,0,90))
for i,x in enumerate(ims): im.paste(x,(0,i*(h+6)))
im.save(o+'.png'); print(im.size)
import os
[os.remove(f'{o}-{i}.png') for i in range(n)]
`, out, String(n)], { stdio: 'inherit' });
})();
