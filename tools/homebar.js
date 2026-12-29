const { chromium } = require('playwright');
const [, , base, out, w = '1440', h = '900'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto(base + '/#opportunity'); await p.waitForTimeout(3000); await p.mouse.move(700, 600); await p.waitForTimeout(5000);
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(1500);
  const n = await p.evaluate(() => [document.documentElement.scrollHeight - innerHeight, scrollY]);
  let i = 0; const seen = [];
  for (let y = n[1]; ; y = Math.min(n[0], y + 420)) { await p.evaluate((v) => scrollTo(0, v), y); await p.waitForTimeout(800); await p.screenshot({ path: `${out}-${i++}.png`, clip: { x: 0, y: 0, width: +w, height: 110 } }); seen.push(Math.round(y) + ':' + await p.evaluate(() => { const s = document.querySelector('.sun'); return [(document.querySelector('.nav .here') || {}).textContent, s.style.opacity, s.style.getPropertyValue('--up')].join('/'); })); if (y >= n[0]) break; }
  console.log(seen.join('  '));
  await b.close();
  require('child_process').execFileSync(process.env.PY || 'python3', ['-c', `
from PIL import Image
import sys,os
o,n=sys.argv[1],int(sys.argv[2])
ims=[Image.open(f'{o}-{i}.png').convert('RGB') for i in range(n)]
w,h=ims[0].size; k=900/w; w,h=int(w*k),int(h*k)
im=Image.new('RGB',(2*(w+6),((n+1)//2)*(h+6)),(255,0,90))
for i,x in enumerate(ims): im.paste(x.resize((w,h),Image.LANCZOS),((i%2)*(w+6),(i//2)*(h+6)))
im.save(o+'.png'); print(im.size); [os.remove(f'{o}-{i}.png') for i in range(n)]
`, out, String(i)], { stdio: 'inherit' });
})();
