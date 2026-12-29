const { chromium } = require('playwright');
const [, , base, out] = process.argv, L = ['', 'zh/', 'hi/', 'es/', 'ar/', 'fr/', 'bn/', 'pt/', 'id/', 'ur/', 'ru/'];
(async () => {
  const b = await chromium.launch(), files = [];
  for (const w of [320, 360, 390]) await Promise.all(L.map(async (l) => {
    const c = await b.newContext({ viewport: { width: w, height: 664 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERROR', l, e.message));
    await p.goto(base + '/' + l + 'opportunities/?q=science'); await p.waitForTimeout(500);
    const read = () => p.evaluate(() => { const f = document.querySelector('.found'), kids = [...f.children].map((e) => e.getBoundingClientRect()), s = document.documentElement; return [Math.round(f.offsetHeight), kids.map((r) => Math.round(r.width)).join('+'), s.scrollWidth - s.clientWidth, innerWidth, document.querySelector('#sort').offsetWidth]; });
    const shut = await read();
    await p.locator('#filters-toggle').click(); await p.waitForTimeout(350);
    console.log(w, l || 'en/', 'shut', shut.join(' | '), '   open', (await read()).join(' | '));
    if (w === 360) { await p.evaluate(() => document.querySelector('.found').scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); const f = `${out}-${l.replace('/', '') || 'en'}.png`; await p.locator('.found').screenshot({ path: f }); files.push(f); }
    await c.close();
  }));
  await b.close();
  require('child_process').execFileSync(process.env.PY, ['-c', `
from PIL import Image
import sys
ims=[Image.open(f).convert('RGB') for f in sys.argv[2:]]
H=max(i.size[1] for i in ims); o=Image.new('RGB',(3*330,((len(ims)+2)//3)*(H+8)),(255,0,90))
for i,im in enumerate(ims): o.paste(im,((i%3)*330,(i//3)*(H+8)))
o.save(sys.argv[1]+'.png')`, out, ...files], { stdio: 'inherit' });
})();
