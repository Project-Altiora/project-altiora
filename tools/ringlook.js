const { chromium } = require('playwright'); const { ring } = require('/home/user/project-altiora/tests/page_checks.js'); const fs = require('fs');
const { base, dir } = JSON.parse(process.argv[2]);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 320, height: 900 } }), p = await c.newPage();
  const shot = p.screenshot.bind(p); let n = 0, name = 'x'; p.screenshot = async (o) => { const x = await shot(o); fs.writeFileSync(`${dir}/ring-${name}${n++ % 2}.png`, x); return x; };
  const say = () => p.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e), r = e.getBoundingClientRect(); return [e.id || e.tagName, s.outline, s.outlineOffset, ...[r.x, r.y, r.width, r.height, scrollY].map(Math.round)].join(' '); });
  await p.goto(base + '/opportunities/'); await p.waitForTimeout(800);
  await p.click('#filters-toggle'); await p.waitForTimeout(500); await p.keyboard.press('Tab');
  await p.evaluate(() => document.querySelector('#filters-toggle').focus()); await p.waitForTimeout(200);
  name = 'toggle'; n = 0; console.log(await say(), await ring(p));
  await p.click('#filters-toggle'); await p.waitForTimeout(300);
  await p.evaluate(() => [...document.querySelectorAll('[data-compare]')].slice(0, 2).forEach((e) => e.click())); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('#show-compare').click()); await p.waitForTimeout(400);
  for (let i = 0; i < 4; i++) { name = 'cmp' + i; n = 0; console.log(i, await say(), await ring(p)); await p.keyboard.press('Tab'); await p.waitForTimeout(100); }
  await b.close();
})();
