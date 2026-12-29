const { chromium } = require('playwright');
const [, , url, w, h, action, out, times, crop = '130', before = ''] = process.argv;
const HOLD = () => {
  const real = performance.now.bind(performance), raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window), queue = new Map();
  let t = 0, held = false, id = 0;
  performance.now = () => (held ? t : real());
  window.requestAnimationFrame = (f) => (held ? (queue.set(++id, f), id) : raf((now) => f(held ? t : now)));
  window.cancelAnimationFrame = (n) => (queue.delete(n) ? undefined : caf(n));
  window.hold = () => { t = real(); held = true; return new Promise((ok) => raf(() => raf(() => ok()))); };
  window.pass = (ms, step = 1000 / 60) => { for (let left = ms; left > .01; left -= step) { t += Math.min(left, step); const due = [...queue.values()]; queue.clear(); due.forEach((f) => f(t)); } return queue.size; };
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DSF || 1), hasTouch: +w < 700, isMobile: +w < 700 }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.addInitScript(HOLD);
  await p.goto(url); await p.waitForTimeout(+(process.env.WAIT || 1200));
  if (before) { await p.evaluate(before); await p.waitForTimeout(1500); }
  await p.evaluate(() => hold());
  for (let i = 0; i < 30; i++) if (!await p.evaluate(() => pass(100))) break;
  const run = async (a) => { if (a.startsWith('hover ')) { const l = await p.locator(a.slice(6)).first().boundingBox(); await p.mouse.move(l.x + l.width / 2, l.y + l.height / 2); } else if (a.startsWith('key ')) await p.keyboard.press(a.slice(4)); else await p.evaluate(a); await p.waitForTimeout(60); };
  const steps = action.split('||'); await run(steps[0]);
  let was = 0, n = 0; const later = steps.slice(1).map((x) => { const m = x.match(/^@(\d+) (.*)$/); return [+m[1], m[2]]; });
  for (const t of times.split(',').map(Number)) {
    for (const l of later) if (l[0] <= t && !l[2]) { await p.evaluate((ms) => pass(ms, 1000 / 60), l[0] - was); was = l[0]; await run(l[1]); l[2] = true; }
    if (t > was) await p.evaluate((ms) => pass(ms, 1000 / 60), t - was); was = t;
    await p.screenshot({ path: `${out}-${n++}.png`, clip: { x: 0, y: 0, width: +w, height: +crop } });
    if (process.env.SAY) console.log(t, JSON.stringify(await p.evaluate(process.env.SAY)));
  }
  await b.close();
  require('child_process').execFileSync(process.env.PY || 'python3', ['-c', `
from PIL import Image,ImageDraw
import sys,os
o,n,cols,times=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4].split(',')
ims=[Image.open(f'{o}-{i}.png').convert('RGB') for i in range(n)]
w,h=ims[0].size; k=min(1,(1440 if cols==1 else 1800)/cols/w); w,h=int(w*k),int(h*k)
rows=(n+cols-1)//cols
im=Image.new('RGB',(cols*(w+6),rows*(h+6)),(255,0,90)); d=ImageDraw.Draw(im)
for i,x in enumerate(ims):
    a,b=(i%cols)*(w+6),(i//cols)*(h+6)
    im.paste(x.resize((w,h),Image.LANCZOS),(a,b)); d.rectangle((a,b,a+46,b+12),fill=(0,0,0)); d.text((a+2,b),times[i]+' ms',fill=(255,255,255))
im.save(o+'.png'); print(im.size)
[os.remove(f'{o}-{i}.png') for i in range(n)]
`, out, String(n), process.env.COLS || '1', times], { stdio: 'inherit' });
})();
