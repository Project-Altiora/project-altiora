const { chromium } = require('playwright');
const [, , base, out, widths = '1024,1180,1440', path = 'programmes/'] = process.argv;
(async () => {
  const b = await chromium.launch();
  let n = 0; const all = [];
  for (const w of widths.split(',').map(Number)) {
    const c = await b.newContext({ viewport: { width: w, height: 800 } }), p = await c.newPage();
    for (const l of ['', 'fr/', 'es/', 'pt/', 'id/', 'ru/', 'ar/', 'ur/', 'hi/', 'bn/', 'zh/']) {
      await p.goto(base + '/' + l + path); await p.waitForTimeout(350);
      for (const y of [0, 500]) {
        await p.evaluate((v) => scrollTo(0, v), y); await p.waitForTimeout(550);
        const f = await p.evaluate(() => {
          const of = (e) => e.getBoundingClientRect(), g = of(document.querySelector('.bar>.glass')), logo = of(document.querySelector('.brand').firstElementChild), name = document.querySelector('.name'), links = [...document.querySelectorAll('.nav a')].map(of), globe = document.querySelector('.langs-bar summary'), t = of(globe), rtl = document.dir === 'rtl', r = document.createRange();
          r.selectNodeContents(name); const nm = r.getBoundingClientRect(), shown = +getComputedStyle(name).opacity > 0, first = rtl ? innerWidth - links[0].right : links[0].left, nameEnd = rtl ? innerWidth - nm.left : nm.right, logoEnd = rtl ? innerWidth - logo.left : logo.right, last = rtl ? innerWidth - links.at(-1).left : links.at(-1).right, tongue = rtl ? innerWidth - of(globe.querySelector('svg')).right : of(globe.querySelector('svg')).left;
          const inner = (b) => b.left >= g.left + 4 && b.right <= g.right - 4, sun = of(document.querySelector('.sun')), here = document.querySelector('.nav [aria-current]'), hr = document.createRange(); hr.selectNodeContents(here.lastChild); const h = hr.getBoundingClientRect();
          return { gapBrand: Math.round(first - (shown ? nameEnd : logoEnd)), gapTongue: Math.round(tongue - last), in: inner(logo) && links.every(inner) && inner(of(globe.querySelector('svg'))), glass: [g.left, g.right, g.height].map(Math.round).join(), off: +(g.left + g.right - innerWidth).toFixed(0) / 2, sun: +((sun.left + sun.right) / 2 - (h.left + h.right) / 2).toFixed(1), over: document.documentElement.scrollWidth - innerWidth };
        });
        all.push([w, l || 'en', y, JSON.stringify(f)].join(' '));
        await p.screenshot({ path: `${out}-${n++}.png`, clip: { x: 0, y: 0, width: w, height: 92 } });
      }
    }
    await c.close();
  }
  console.log(all.join('\n'));
  await b.close();
  require('child_process').execFileSync(process.env.PY || 'python3', ['-c', `
from PIL import Image
import sys,os
o,n=sys.argv[1],int(sys.argv[2])
ims=[Image.open(f'{o}-{i}.png').convert('RGB') for i in range(n)]
w=max(x.size[0] for x in ims); h=ims[0].size[1]; k=min(1,900/w)
W,H=int(w*k),int(h*k)
im=Image.new('RGB',(2*(W+6),((n+1)//2)*(H+4)),(255,0,90))
for i,x in enumerate(ims):
    x=x.resize((int(x.size[0]*k),H),Image.LANCZOS); im.paste(x,((i%2)*(W+6),(i//2)*(H+4)))
im.save(o+'.png'); print(im.size); [os.remove(f'{o}-{i}.png') for i in range(n)]
`, out, String(n)], { stdio: 'inherit' });
})();
