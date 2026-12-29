const fs = require('fs'), T = '/home/user/project-altiora/tests/';
const { chromium } = require('playwright'), { HOLD } = require(T + 'held_clock');
const src = fs.readFileSync(T + 'flight_browser.js', 'utf8'), WATCH = eval(src.slice(src.indexOf('const WATCH = ') + 14, src.indexOf('async function open')).trim().replace(/;$/, ''));
const [, , base, path, wh, key = 'ArrowDown', ms = '700'] = process.argv, [w, h] = wh.split('x').map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 700, isMobile: w < 700 }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await c.addInitScript(HOLD); await c.addInitScript(WATCH);
  await p.goto(base + path + '#opportunity');
  await p.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene && [...document.querySelectorAll('.planet img')].every((i) => i.naturalWidth), null, { timeout: 20000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { window.blind = true; return hold(); });
  if (key === 'ArrowUp') { await p.keyboard.press('ArrowDown'); await p.evaluate(() => film(1500)); }
  await p.keyboard.press(key);
  const seen = await p.evaluate((ms) => {
    const out = [], list = lines();
    for (let t = 0; t < ms; t += 1000 / 60) {
      pass(1000 / 60);
      const f = read(list), words = [...document.querySelectorAll('.scene.opportunity .words')].map((e) => (+getComputedStyle(e).opacity).toFixed(2)).join();
      out.push([Math.round(t + 16.7), Math.round(f.top), words, [f.planet.x, f.planet.y, f.planet.r].map(Math.round).join(' '), f.planet.on.toFixed(2), f.crossed.join('; ')].join(' | '));
    }
    return out;
  }, +ms);
  console.log(seen.join('\n'));
  await b.close();
})();
