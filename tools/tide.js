const { chromium } = require('playwright'); const { execFileSync } = require('child_process'); const fs = require('fs');
const [, , url, size, out, act, times = '0,40,80,120,160,200,260,320,400', y = '#found', cols = '3', prep = ''] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), b = await chromium.launch(), c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  await p.goto(url); await p.waitForTimeout(700);
  if (/^[#.]/.test(y)) await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start', behavior: 'instant' }), y); else await p.evaluate((t) => scrollTo(0, +t), y);
  await p.evaluate(() => document.querySelector('.finder').dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))); await p.waitForFunction(() => window.AltioraTide); await p.waitForTimeout(500);
  if (prep) { await p.evaluate(prep); await p.waitForTimeout(900); }
  await p.evaluate((a) => { (0, eval)(a); window.held = document.getAnimations().filter((x) => x.effect && x.effect.target && x.effect.target.closest('.finder>div:last-child')); held.forEach((x) => x.pause()); }, act);
  const files = [];
  for (const t of times.split(',').map(Number)) {
    await p.evaluate((t) => held.forEach((x) => { x.currentTime = t; }), t); const f = `${out}-${t}.png`; await p.screenshot({ path: f }); files.push(f);
  }
  console.log(await p.evaluate(() => [held.length, Math.max(...held.map((x) => x.effect.getComputedTiming().endTime)), document.querySelector('#count').textContent, scrollY].join(' ')));
  await p.evaluate(() => held.forEach((x) => { try { x.finish(); } catch (e) {} })); await p.waitForTimeout(300); console.log('left', await p.evaluate(() => document.querySelectorAll('.tide').length)); await p.screenshot({ path: `${out}-end.png` }); files.push(`${out}-end.png`);
  await b.close();
  execFileSync(process.env.PY, ['-c', `
import sys
from PIL import Image, ImageDraw
f=sys.argv[3:]; n=int(sys.argv[2]); im=[Image.open(x).convert('RGB') for x in f]; w,h=im[0].size; r=(len(im)+n-1)//n
c=Image.new('RGB',(n*w+(n-1)*8,r*h+(r-1)*8),'white')
for i,x in enumerate(im):
    ImageDraw.Draw(x).text((6,h-16),f[i].split('-')[-1][:-4]+' ms',fill='red'); c.paste(x,((i%n)*(w+8),(i//n)*(h+8)))
c.thumbnail((2500,2500)); c.save(sys.argv[1]); print(c.size)`, out + '.png', cols, ...files], { stdio: 'inherit' });
})();
