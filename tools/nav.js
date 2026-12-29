const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  const c = await b.newContext({ viewport: { width: 1200, height: 800 } });
  await c.addInitScript(() => {
    addEventListener('pagereveal', (e) => { const a = navigation.activation; window.got = { vt: !!e.viewTransition, url: a && a.from && a.from.url, index: a && a.from && a.from.index, mine: a && a.entry.index, type: a && a.navigationType, state: a && a.from && a.from.getState(), own: navigation.currentEntry.getState() }; });
    addEventListener('pageswap', (e) => { window.swap = { url: e.activation && e.activation.entry.url, state: e.activation && e.activation.entry.getState() }; if (window.late) navigation.updateCurrentEntry({ state: { late: location.pathname } }); });
  });
  const p = await c.newPage();
  await p.goto('http://127.0.0.1:4802/programmes/');
  await p.waitForTimeout(500);
  await p.evaluate(() => navigation.updateCurrentEntry({ state: { at: location.pathname } }));
  console.log('after set', await p.evaluate(() => navigation.currentEntry.getState()));
  await p.evaluate(() => history.replaceState({ x: 1 }, '', location.href));
  console.log('after replaceState', await p.evaluate(() => navigation.currentEntry.getState()));
  await p.evaluate(() => navigation.updateCurrentEntry({ state: { at: location.pathname } }));
  await p.click('.nav a[href$="team/"]'); await p.waitForTimeout(900);
  console.log('team', JSON.stringify(await p.evaluate(() => window.got)));
  await p.evaluate(() => { window.late = true; });
  await p.goBack(); await p.waitForTimeout(900);
  console.log('back', JSON.stringify(await p.evaluate(() => [window.got, window.swap])));
  await b.close();
})();
