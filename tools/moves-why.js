const { open } = require('./three.js'), fs = require('fs'), cfg = JSON.parse(fs.readFileSync(__dirname + '/../runs/moves.json'));
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 700))); p.on('console', (m) => console.log('  >', m.text()));
  await p.addInitScript(() => { const t = (n) => (...a) => console.log(Math.round(performance.now()), n, ...a.map((x) => JSON.stringify(x))); const sm = HTMLDialogElement.prototype.showModal, cl = HTMLDialogElement.prototype.close; HTMLDialogElement.prototype.showModal = function () { t('showModal')(); return sm.call(this); }; HTMLDialogElement.prototype.close = function () { t('close')(new Error().stack.split('\n').slice(2, 6).map((x) => x.trim().replace(/http\S+\//, ''))); return cl.call(this); }; addEventListener('popstate', () => t('popstate')(location.hash, history.state), true); document.addEventListener('close', () => t('close event')(), true); });
  await p.goto(cfg.base + '/team/'); await p.waitForSelector('.crew.set'); await p.waitForTimeout(1700);
  const w = (n) => p.waitForTimeout(n);
  await p.evaluate(() => document.querySelectorAll('.profile-link')[1].click()); await w(1200);
  await p.keyboard.press('Escape'); for (let i = 0; i < 60; i++) { if (await p.evaluate(() => !document.querySelector('dialog[open]') && location.hash === '' && document.activeElement.className === 'profile-link')) break; await w(50); } console.log('forward'); await p.goForward(); await w(1500);
  console.log(await p.evaluate(() => [!!document.querySelector('dialog[open]'), JSON.stringify(altioraPerson.state)]));
  await b.close();
})();
