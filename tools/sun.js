const { chromium } = require('playwright');
const [, , base, out] = process.argv;
const SHOTS = [['/team/', 0, 'Team'], ['/programmes/', 700, 'What we do'], ['/programmes/', 1500, 'What we do'], ['/programmes/', 'end', 'What we do'], ['/start/', 0, 'Start here'], ['/start/', 200, 'Start here'], ['/#health', 0, 'Health'], ['/#knowledge', 0, 'Knowledge'], ['/#opportunity', 0, 'Opportunity']];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 4 });
  let n = 0;
  for (const [path, y, word] of SHOTS) {
    const p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERROR', e.message));
    await p.goto(base + path); await p.waitForTimeout(path.includes('#') ? 3500 : 900);
    if (path.includes('#')) { await p.mouse.move(400, 700); await p.waitForTimeout(4000); }
    if (y) { await p.evaluate((v) => scrollTo(0, v === 'end' ? 1e6 : v), y); await p.waitForTimeout(900); }
    const g = await p.evaluate((w) => { const a = [...document.querySelectorAll('.nav a')].find((x) => x.textContent.trim() === w).getBoundingClientRect(), g = document.querySelector('.bar>.glass').getBoundingClientRect(); return [a.x + a.width / 2, g.y, g.height, document.documentElement.dataset.tone]; }, word);
    await p.screenshot({ path: `${out}-${n++}.png`, clip: { x: g[0] - 105, y: Math.max(0, g[1] - 4), width: 210, height: 78 } });
    await p.close();
  }
  await b.close();
  require('child_process').execFileSync(process.env.PY || 'python3', ['-c', `
from PIL import Image
import sys,os
o,n=sys.argv[1],int(sys.argv[2])
ims=[Image.open(f'{o}-{i}.png').convert('RGB') for i in range(n)]
w,h=ims[0].size; w//=2; h//=2
cols=3; rows=(n+cols-1)//cols
im=Image.new('RGB',(cols*(w+6),rows*(h+6)),(255,0,90))
for i,x in enumerate(ims): im.paste(x.resize((w,h),Image.LANCZOS),((i%cols)*(w+6),(i//cols)*(h+6)))
im.save(o+'.png'); print(im.size)
[os.remove(f'{o}-{i}.png') for i in range(n)]
`, out, String(n)], { stdio: 'inherit' });
})();
