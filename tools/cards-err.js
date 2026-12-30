const { open } = require('./three.js'), base = process.argv[2];
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 700)));
  await p.goto(base + '/team/'); await p.waitForSelector('.crew.set'); await p.waitForTimeout(1500);
  await p.locator('.member[data-person="synthetic-two"] .profile-link').click(); await p.waitForTimeout(1200);
  for (let i = 0; i < 8; i++) { await p.click('.profile-next'); await p.waitForTimeout(130); console.log(await p.evaluate(() => document.querySelector('dialog.profile h2').textContent)); }
  await b.close();
})();
