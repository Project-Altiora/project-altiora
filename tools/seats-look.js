const { open } = require('./three.js'), fs = require('fs'), cfg = JSON.parse(fs.readFileSync(__dirname + '/../runs/seats.json')), src = fs.readFileSync('/home/user/project-altiora/tests/team_seats.js', 'utf8');
const thin = eval('(' + src.slice(src.indexOf('function thin'), src.indexOf('function seated')) + ')'), seated = eval('(' + src.slice(src.indexOf('function seated'), src.indexOf('run(async')) + ')');
const [lang, most, alone, size, out, from] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: from ? +from : w, height: h }, reducedMotion: 'reduce' })).newPage();
  await p.addInitScript(thin, [+most, alone === '1']); await p.goto(cfg.base + '/' + (lang === 'en' ? '' : lang + '/') + 'team/'); await p.waitForSelector('.crew.set'); await p.waitForTimeout(400);
  if (from) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300); }
  console.log((await p.evaluate(seated)).join('\n') || 'no fault');
  console.log(JSON.stringify(await p.evaluate(() => { const c = document.querySelector('.crew'), d = c.querySelector('.dome').getBoundingClientRect(); return { W: c.clientWidth, tall: Math.round(d.height), spots: [...document.querySelectorAll('.orbit .group :is(h2,.member)')].map((e) => { const b = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 12), Math.round(b.left + b.width / 2 - c.clientWidth / 2), Math.round(b.top - d.top), Math.round(b.width), Math.round(b.height)]; }) }; })));
  if (out) { await p.setViewportSize({ width: w, height: Math.min(4000, await p.evaluate(() => document.querySelector('.crew').getBoundingClientRect().bottom + scrollY + 40 | 0)) }); await p.waitForTimeout(500); await p.screenshot({ path: out }); }
  await b.close();
})();
