const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.addInitScript(() => { window.log = []; const old = Node.prototype.appendChild; let n = 0; Node.prototype.appendChild = function (x) { if (this.id === 'cards' && n++ % 39 === 0) log.push(Math.round(performance.now()) + ' ' + new Error().stack.split('\n').slice(2, 7).map((l) => l.trim().replace(/https?:\/\/[^/]+\/assets\//, '')).join(' < ')); return old.call(this, x); }; addEventListener('popstate', (e) => { const s = e.stopImmediatePropagation; e.stopImmediatePropagation = function () { log.push('stopped ' + new Error().stack.split('\n')[2].trim()); return s.call(this); }; log.push('popstate goal ' + !!altioraPassage.goal); }, true); });
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.mouse.move(700, 600); await p.mouse.move(709, 606);
  await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide);
  const A = 'cern-beamline-for-schools-2027';
  await p.evaluate((id) => document.getElementById('o-' + id).scrollIntoView({ block: 'center', behavior: 'instant' }), A); await p.waitForTimeout(600);
  await p.evaluate((id) => { log.push('click'); document.querySelector('#t-' + id).click(); }, A); await p.waitForTimeout(200);
  await p.evaluate(() => { log.push('back'); history.back(); }); await p.waitForTimeout(1500);
  for (const l of await p.evaluate(() => log)) console.log(l);
  await b.close();
})();
