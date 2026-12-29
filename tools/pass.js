const { chromium } = require('playwright');
const [, , url, w, h, press, name, times = '0,60,120,200,300,400', extra = ''] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 700, isMobile: +w < 700 });
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  p.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  const cdp = await c.newCDPSession(p);
  await cdp.send('Animation.enable');
  await p.goto(url);
  await p.waitForTimeout(+(process.env.WAIT || 1200));
  if (extra) { await p.evaluate(extra); await p.waitForTimeout(600); }
  const steps = press.split('|');
  for (const [i, s] of steps.entries()) {
    const last = i === steps.length - 1;
    if (last) await cdp.send('Animation.setPlaybackRate', { playbackRate: .00001 });
    if (s === 'BACK') p.goBack().catch(() => {});
    else if (s === 'FORWARD') p.goForward().catch(() => {});
    else {
      const l = p.locator(s).first();
      await l.scrollIntoViewIfNeeded();
      const box = await l.boundingBox();
      await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await p.waitForTimeout(500);
      if (process.env.AJAR && last) { await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 }); await c.route('**/*', (r) => (r.request().isNavigationRequest() ? setTimeout(() => r.continue(), 700) : r.continue())); }
      await p.mouse.down(); await p.mouse.up();
      if (process.env.AJAR && last) { await p.waitForTimeout(350); await p.screenshot({ path: `${name}-ajar.png` }); await cdp.send('Animation.setPlaybackRate', { playbackRate: .00001 }); await p.waitForTimeout(700); }
    }
    await p.waitForTimeout(last ? 700 : 1500);
  }
  const state = await p.evaluate(() => ({ url: location.pathname, kind: document.documentElement.dataset.passage, style: document.documentElement.getAttribute('style'), n: document.getAnimations().map((a) => (a.effect.pseudoElement || a.effect.target.className) + ' ' + (a.animationName || a.transitionProperty)) }));
  console.log(JSON.stringify(state));
  let i = 0;
  for (const t of times.split(',')) {
    await p.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), +t);
    await p.waitForTimeout(150);
    await p.screenshot({ path: `${name}-${i++}.png` });
  }
  await b.close();
  require('child_process').execFileSync(process.env.PY || 'python3', ['-c', `
from PIL import Image
import sys
n,k,w,h=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
cols=3 if w>700 else 6
s=(480/w) if w>700 else (250/w)
W,H=int(w*s),int(h*s)
rows=(k+cols-1)//cols
out=Image.new('RGB',(cols*W+(cols-1)*6,rows*H+(rows-1)*6),(255,0,90))
for i in range(k): out.paste(Image.open(f'{n}-{i}.png').convert('RGB').resize((W,H),Image.LANCZOS),((i%cols)*(W+6),(i//cols)*(H+6)))
out.save(n+'.png')
`, name, String(i), w, h], { stdio: 'inherit' });
})();
