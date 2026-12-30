const { open } = require('./three.js');
(async () => {
  const b = await open(process.argv[2] || 'chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), t0 = Date.now(), say = (...x) => console.log(Date.now() - t0, ...x);
  p.on('pageerror', (e) => say('ERROR', e.name, e.message, (e.stack || '').slice(0, 900)));
  p.on('framenavigated', (f) => say('at', f.url()));
  const there = (path) => p.waitForFunction((p) => location.pathname.endsWith('/' + p) && !altioraPassage.moving, path, { timeout: 8000 }).then(() => say('there', path), (e) => say('NOT', path, e.message.slice(0, 80)));
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.mouse.move(300, 300); await p.mouse.move(320, 320); await p.waitForFunction(() => document.getElementById('cards').tide); await p.waitForTimeout(2000);
  for (const path of ['start/', 'volunteer/']) { await p.evaluate((x) => document.querySelector(`a[href$="${x}"]`).click(), path); await there(path); }
  await p.mouse.move(400, 300); await p.waitForFunction(() => document.getElementById('cards').tide, null, { timeout: 5000 }).catch((e) => say('no tide'));
  say(await p.evaluate(() => [location.pathname, !!document.getElementById('cards'), !!document.getElementById('empty'), !!document.getElementById('tide'), document.querySelectorAll('script[src*=tide]').length].join()));
  for (const path of ['start/', 'opportunities/']) { await p.evaluate(() => history.back()); await there(path); }
  say(await p.evaluate(() => [location.pathname, !!document.getElementById('cards'), document.getElementById('cards') && !!document.getElementById('cards').tide].join()));
  await b.close();
})();
