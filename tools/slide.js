const { chromium } = require('playwright');
const [, , base, size, out, from = '3', keys = 'ArrowDown', times = '40,90,140,200,260,330,420,600'] = process.argv;
const { loaded, follow } = require('/home/user/project-altiora/tests/film_ready.js');
(async () => {
  const [w, h] = size === 'tall' ? [390, 844] : [1440, 900];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 700, isMobile: w < 700 });
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance);
    let shift = 0, frozen = null; const held = [];
    window.freeze = () => { frozen = now() - shift; };
    window.go = (ms) => { frozen += ms; const list = held.splice(0); list.forEach((f) => f(frozen)); };
    window.thaw = () => { shift = now() - frozen; frozen = null; held.splice(0).forEach((f) => raf(f)); };
    performance.now = () => (frozen === null ? now() - shift : frozen);
    window.requestAnimationFrame = (f) => { if (frozen === null) return raf((t) => (frozen === null ? f(t - shift) : held.push(f))); held.push(f); return held.length; };
  });
  await p.goto(base + '/' + (from === '3' ? '#opportunity' : from === '2' ? '#knowledge' : from === '1' ? '#health' : from === '4' ? '#letter' : ''));
  await p.waitForTimeout(4500);
  await p.evaluate(() => window.freeze());
  await p.keyboard.press(keys);
  const names = []; let at = 0;
  for (const t of times.split(',').map(Number)) {
    while (at < t) { const d = Math.min(16.667, t - at); await p.evaluate((d) => window.go(d), d); at += d; }
    await p.screenshot({ path: `${out}-${names.length}.png`, animations: 'allow' }); names.push(t + ' ms');
  }
  await b.close();
  require('child_process').execFileSync('/tmp/claude-0/s/060437587266/scratchpad/venv/bin/python', ['-c', `
from PIL import Image,ImageDraw
import sys,json
out,names,cols=sys.argv[1],json.loads(sys.argv[2]),int(sys.argv[3])
ims=[Image.open(f'{out}-{i}.png').convert('RGB') for i in range(len(names))]
w,h=ims[0].size
s=(1560-6*(cols-1))/cols/w; W,H=int(w*s),int(h*s); rows=(len(ims)+cols-1)//cols
im=Image.new('RGB',(cols*(W+6)-6,rows*(H+20)),(120,30,60)); d=ImageDraw.Draw(im)
for k,x in enumerate(ims):
  X,Y=(k%cols)*(W+6),(k//cols)*(H+20); im.paste(x.resize((W,H),Image.LANCZOS),(X,Y+14)); d.text((X+3,Y+1),names[k],fill=(255,255,255))
im.save(out+'.png'); print(im.size)
`, out, JSON.stringify(names), w < 700 ? '8' : '3'], { stdio: 'inherit' });
})();
