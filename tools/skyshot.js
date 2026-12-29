const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const [, , out, spec, size = '1440x900', js = ''] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), b = await chromium.launch(), files = [];
  const jobs = spec.split('|');
  await Promise.all(jobs.map(async (job, i) => {
    const [base, words = '', y = '0'] = job.split('@');
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 700, isMobile: w < 700 });
    const p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERROR', job, e.message));
    p.on('console', (m) => m.type() === 'error' && console.log('console', job, m.text()));
    await p.goto(base.includes('/opp') ? base : base + '/opportunities/'); await p.waitForTimeout(900);
    if (words) { await p.locator('#q').click(); await p.keyboard.type(words, { delay: 25 }); await p.waitForTimeout(700); }
    if (+y) { await p.evaluate((y) => scrollTo(0, y), +y); await p.waitForTimeout(400); }
    if (js) { console.log(job, JSON.stringify(await p.evaluate(js))); await p.waitForTimeout(500); }
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) console.log('spills', job, wide);
    files[i] = `${out}-${i}.png`;
    await p.screenshot({ path: files[i] });
  }));
  await b.close();
  execFileSync(process.env.PY || 'python3', ['-c', `
from PIL import Image
import sys
out,cols=sys.argv[1],int(sys.argv[2]); ims=[Image.open(f).convert('RGB') for f in sys.argv[3:]]
w,h=ims[0].size
s=min(1,(1500/cols)/w)
W,H=int(w*s),int(h*s); rows=(len(ims)+cols-1)//cols
o=Image.new('RGB',(cols*W+(cols-1)*6,rows*H+(rows-1)*6),(255,0,90))
for i,im in enumerate(ims): o.paste(im.resize((W,H),Image.LANCZOS),((i%cols)*(W+6),(i//cols)*(H+6)))
o.save(out+'.png')
`, out, String(w > 700 ? Math.min(2, jobs.length) : Math.min(5, jobs.length)), ...files], { stdio: 'inherit' });
})();
