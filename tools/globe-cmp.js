const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch(), S = '/tmp/claude-0/s/060437587266/scratchpad/runs/', side = +process.argv[2] || 250, uri = (f) => 'data:image/svg+xml,' + encodeURIComponent(fs.readFileSync(f, 'utf8'));
  const p = await b.newPage({ viewport: { width: side * 4 + 100, height: side + 40 }, deviceScaleFactor: +process.argv[3] || 2 });
  const old = uri('/home/user/project-altiora/src/media/home/film/print-earth.svg');
  await p.setContent(`<style>body{margin:20px;background:#ffc49c;display:flex;gap:20px}.g{position:relative;width:${side}px;height:${side}px;border-radius:50%;overflow:hidden;background:#0b0a2a}img{position:absolute;max-width:none}.o{left:-34.6%;top:-96.25%;width:160%}.n{left:0;top:0;width:100%}</style><div class="g"><img class="o" src="${old}"></div>` + [3, 5, 7].map((k) => `<div class="g"><img class="n" src="${uri(S + 'globe-' + k + '.svg')}"></div>`).join(''));
  await p.waitForTimeout(400);
  await p.screenshot({ path: S + 'globe-cmp.png' });
  await b.close();
})();
