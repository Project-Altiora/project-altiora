const { chromium } = require('playwright'), { execFileSync } = require('child_process');
const [, , base, out, jobs = 'about/@1500|privacy/@900|ar/privacy/@900|team/@1200'] = process.argv;
(async () => {
  const b = await chromium.launch(), n = [];
  await Promise.all(jobs.split('|').map(async (j, i) => {
    const [path, y] = j.split('@'), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await c.newPage();
    await p.goto(base + '/' + path); await p.evaluate((y) => scrollTo(0, y), +y); await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}-${i}.png`, clip: { x: 0, y: 844 - 200, width: 390, height: 200 } }); n[i] = `${out}-${i}.png`;
  }));
  await b.close();
  execFileSync('/tmp/claude-0/s/060437587266/scratchpad/venv/bin/python', ['-c', `
from PIL import Image
import sys,os
f=sys.argv[2:]; ims=[Image.open(x).convert('RGB') for x in f]; w,h=ims[0].size; cols=2; rows=(len(ims)+1)//2
im=Image.new('RGB',(cols*(w+8)-8,rows*(h+8)-8),(200,0,90))
for k,x in enumerate(ims): im.paste(x,((k%cols)*(w+8),(k//cols)*(h+8)))
im.save(sys.argv[1]+'.jpg',quality=90); [os.remove(x) for x in f]`, out, ...n]);
})();
