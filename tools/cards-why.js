const { open } = require('./three.js'), base = process.argv[2];
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage(); p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 500)));
  await p.goto(base + '/team/'); await p.waitForSelector('.crew.set'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.member[data-person="synthetic-two"] .profile-link').click()); await p.waitForTimeout(1200);
  console.log(await p.evaluate(() => document.querySelector('.profile-steps').outerHTML.slice(0, 700)));
  await p.goto(base + '/programmes/mental-health-wellbeing/'); await p.evaluate(() => document.querySelector('.people a[href$="synthetic-two"]').scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForFunction(() => window.altioraPerson); await p.focus('.people a[href$="synthetic-two"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
  const s = () => p.evaluate(() => [location.pathname + location.hash, (document.querySelector('base') || {}).href, document.querySelectorAll('base').length, !!document.querySelector('dialog[open]'), JSON.stringify(history.state)]);
  console.log(JSON.stringify(await s())); await p.keyboard.press('Escape'); for (const t of [30, 100, 500, 800]) { await p.waitForTimeout(t); console.log(JSON.stringify(await s())); }
  await b.close();
})();
