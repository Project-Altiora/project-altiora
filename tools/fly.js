const { chromium } = require('playwright');
const [, , base, wh, out, script, cols = '4', K = '1', lang = ''] = process.argv;
const { execFileSync } = require('child_process');
(async () => {
  const [w, h] = wh.split('x').map(Number), phone = w < 700;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +K, hasTouch: phone, isMobile: phone });
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance);
    let shift = 0, frozen = null; const held = [];
    window.freeze = () => { frozen = now() - shift; document.getAnimations().forEach((a) => a.pause()); };
    window.go = (ms) => { frozen += ms; const list = held.splice(0); list.forEach((f) => f(frozen)); document.getAnimations().forEach((a) => { a.pause(); a.currentTime = (+a.currentTime || 0) + ms; }); };
    performance.now = () => (frozen === null ? now() - shift : frozen);
    window.requestAnimationFrame = (f) => { if (frozen === null) return raf((t) => (frozen === null ? f(t - shift) : held.push(f))); held.push(f); return held.length; };
  });
  const [first, ...steps] = script.split('|');
  await p.goto(base + '/' + lang + first);
  await p.waitForFunction(() => document.querySelector('.picture').classList.contains('shown'), null, { timeout: 30000 }).catch(() => console.log('no film'));
  await p.waitForTimeout(700);
  const names = []; let clip;
  for (const s of steps) {
    const [what, v = ''] = s.split('=');
    if (what === 'freeze') await p.evaluate(() => freeze());
    else if (what === 'key') await p.keyboard.press(v);
    else if (what === 'scroll') await p.evaluate((y) => scrollTo(0, y), +v);
    else if (what === 'js') await p.evaluate(v);
    else if (what === 'wait') await p.waitForTimeout(+v);
    else if (what === 'clip') { const [x, y, ww, hh] = v.split(',').map(Number); clip = v ? { x, y, width: ww, height: hh } : undefined; }
    else if (what === 'shot') { await p.screenshot({ path: `${out}-${names.length}.png`, clip }); names.push(v || 'rest'); }
    else if (what === 'at') { let at = 0; for (const t of v.split(',').map(Number)) { while (at < t) { const d = Math.min(16.667, t - at); await p.evaluate((d) => go(d), d); at += d; } await p.screenshot({ path: `${out}-${names.length}.png`, clip }); names.push(t + ' ms'); } }
  }
  await b.close();
  execFileSync('/tmp/claude-0/s/060437587266/scratchpad/venv/bin/python', ['-c', `
from PIL import Image,ImageDraw
import sys,json,os
out,names,cols=sys.argv[1],json.loads(sys.argv[2]),int(sys.argv[3])
ims=[Image.open(f'{out}-{i}.png').convert('RGB') for i in range(len(names))]
w,h=ims[0].size
s=min(1,(1560-6*(cols-1))/cols/w); W,H=int(w*s),int(h*s); rows=(len(ims)+cols-1)//cols
im=Image.new('RGB',(cols*(W+6)-6,rows*(H+20)),(120,30,60)); d=ImageDraw.Draw(im)
for k,x in enumerate(ims):
  X,Y=(k%cols)*(W+6),(k//cols)*(H+20); im.paste(x.resize((W,H),Image.LANCZOS),(X,Y+14)); d.text((X+3,Y+1),names[k],fill=(255,255,255))
im.save(out+'.png'); print(im.size)
[os.remove(f'{out}-{i}.png') for i in range(len(names))]
`, out, JSON.stringify(names), cols], { stdio: 'inherit' });
})();
