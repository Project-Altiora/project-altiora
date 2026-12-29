const { chromium } = require('playwright');
const [, , out, ...jobs] = process.argv;
(async () => {
  const b = await chromium.launch(), shots = [];
  for (const [i, job] of jobs.entries()) {
    const [url, size = '1440x900', y = '0', act = '', full = ''] = job.split('@'), [w, h] = size.split('x').map(Number);
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERROR', e.message));
    await p.goto(url); await p.waitForTimeout(500);
    if (y !== '0') await p.evaluate((y) => (/^[\d-]+$/.test(y) ? scrollTo({ top: +y, behavior: 'instant' }) : y === 'end' ? scrollTo({ top: 1e6, behavior: 'instant' }) : document.querySelector(y).scrollIntoView({ block: 'center', behavior: 'instant' })), y);
    if (act) await p.evaluate(act);
    await p.waitForTimeout(500);
    const f = `${out}-${i}.png`; await p.screenshot({ path: f, fullPage: !!full }); shots.push(f); await c.close();
  }
  await b.close();
  require('child_process').execFileSync(process.env.PY || '/tmp/claude-0/s/060437587266/scratchpad/venv/bin/python', ['-c', `
import sys
from PIL import Image
im=[Image.open(f).convert('RGB') for f in sys.argv[2:]]
c=Image.new('RGB',(sum(i.width+8 for i in im),max(i.height for i in im)),'white'); x=0
for i in im: c.paste(i,(x,0)); x+=i.width+8
c.thumbnail((2500,2500)); c.save(sys.argv[1]); print(c.size)`, out + '.png', ...shots], { stdio: 'inherit' });
})();
