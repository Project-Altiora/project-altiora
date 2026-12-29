const { chromium } = require('playwright');
const fs = require('fs');
const [, , base, w, h, css, out, list, most = '4'] = process.argv;
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 700, isMobile: +w < 700 });
  const p = await c.newPage(), names = [];
  p.on('pageerror', (e) => console.log('ERROR', p.url(), e.message));
  for (const path of list.split(',')) {
    await p.goto(base + path); await p.waitForTimeout(500);
    if (css !== '-') await p.addStyleTag({ content: fs.readFileSync(css, 'utf8') });
    if (process.env.JS) await p.evaluate(process.env.JS);
    await p.waitForTimeout(400);
    const all = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight), n = Math.min(+most, Math.ceil(all / (+h * .9)) + 1);
    for (let i = 0; i < n; i++) {
      await p.evaluate((v) => scrollTo(0, v), n > 1 ? all * i / (n - 1) : 0); await p.waitForTimeout(450);
      await p.screenshot({ path: `${out}-${names.length}.png` }); names.push(i ? '' : path);
    }
    while (names.length % +most) names.push(null);
  }
  await b.close();
  require('child_process').execFileSync('/tmp/claude-0/s/060437587266/scratchpad/venv/bin/python', ['-c', `
from PIL import Image,ImageDraw
import sys,json,os
out,names,most,wide=sys.argv[1],json.loads(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
im0=Image.open(out+'-0.png'); w,h=im0.size
cols=most*(1 if w>700 else 3)
cols=most if w>700 else most*max(1,12//most)
s=(wide-6*(cols-1))/cols/w
W,H=int(w*s),int(h*s)
rows=(len(names)+cols-1)//cols
im=Image.new('RGB',(cols*(W+6)-6,rows*(H+20)),(30,30,30)); d=ImageDraw.Draw(im)
for k,x in enumerate(names):
  if x is None: continue
  X,Y=(k%cols)*(W+6),(k//cols)*(H+20)
  im.paste(Image.open(f'{out}-{k}.png').convert('RGB').resize((W,H),Image.LANCZOS),(X,Y+14))
  if x: d.text((X+3,Y+1),x,fill=(255,255,255))
im.save(out+'.png'); print(im.size)
`, out, JSON.stringify(names), most, process.env.WIDE || '1560'], { stdio: 'inherit' });
})();
