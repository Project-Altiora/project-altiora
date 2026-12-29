const { chromium } = require('playwright');
const fs = require('fs');
const [, , url, w, h, css, out, from = '.page', step = '.86'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 700, isMobile: +w < 700 });
  const p = await c.newPage();
  await p.goto(url); await p.waitForTimeout(1500);
  if (css !== '-') await p.addStyleTag({ content: fs.readFileSync(css, 'utf8') });
  if (process.env.JS) await p.evaluate(process.env.JS);
  await p.waitForTimeout(1200);
  await p.evaluate((s) => { const e = document.querySelector(s); if (e) scrollTo(0, scrollY + e.getBoundingClientRect().top); }, from); await p.waitForTimeout(1500);
  const parts = [];
  let y = await p.evaluate(() => scrollY);
  for (let i = 0; i < 30; i++) {
    await p.screenshot({ path: `${out}-${i}.png` }); parts.push(i);
    const all = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    if (y >= all - 1) break;
    y = Math.min(all, y + +h * +step); await p.evaluate((v) => scrollTo(0, v), y); await p.waitForTimeout(700); y = await p.evaluate(() => scrollY);
  }
  await b.close();
  require('child_process').execFileSync('/tmp/claude-0/s/060437587266/scratchpad/venv/bin/python', ['-c', `
from PIL import Image
import sys
out,n,cols=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
ims=[Image.open(f'{out}-{i}.png').convert('RGB') for i in range(n)]
w,h=ims[0].size
s=(1500-6*(cols-1))/cols/w
W,H=int(w*s),int(h*s)
rows=(n+cols-1)//cols
im=Image.new('RGB',(cols*(W+6)-6,rows*(H+6)-6),(255,0,90))
for k,x in enumerate(ims): im.paste(x.resize((W,H),Image.LANCZOS),((k%cols)*(W+6),(k//cols)*(H+6)))
im.save(out+'.png')
`, out, String(parts.length), +w < 700 ? '7' : '3'], { stdio: 'inherit' });
})();
