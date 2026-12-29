const { chromium } = require('playwright');
const [, , url, w, h, out, from = '', scale = '1'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale, hasTouch: +w < 700, isMobile: +w < 700, reducedMotion: process.env.CALM ? 'reduce' : null });
  const p = await c.newPage();
  await p.goto(url); await p.waitForTimeout(2500);
  if (from) { await p.evaluate((s) => document.querySelector(s).scrollIntoView(), from); await p.waitForTimeout(1500); }
  const parts = [], top = await p.evaluate(() => scrollY);
  let y = top;
  for (let i = 0; i < 30; i++) {
    await p.screenshot({ path: `${out}-${i}.png` }); parts.push([i, y]);
    const all = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    if (y >= all - 1) break;
    y = Math.min(all, y + +h * .86); await p.evaluate((v) => scrollTo(0, v), y); await p.waitForTimeout(500); y = await p.evaluate(() => scrollY);
  }
  await b.close();
  require('child_process').execFileSync('/tmp/claude-0/s/060437587266/scratchpad/venv/bin/python', ['-c', `
from PIL import Image
import sys,json
out,parts,cols=sys.argv[1],json.loads(sys.argv[2]),int(sys.argv[3])
ims=[Image.open(f'{out}-{i}.png').convert('RGB') for i,_ in parts]
w,h=ims[0].size
s=(1500-6*(cols-1))/cols/w
W,H=int(w*s),int(h*s)
rows=(len(ims)+cols-1)//cols
im=Image.new('RGB',(cols*(W+6)-6,rows*(H+6)-6),(255,0,90))
for k,x in enumerate(ims): im.paste(x.resize((W,H),Image.LANCZOS),((k%cols)*(W+6),(k//cols)*(H+6)))
im.save(out+'.png')
print(im.size)
`, out, JSON.stringify(parts), +w < 700 ? '7' : '3'], { stdio: 'inherit' });
})();
