const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.goto('http://127.0.0.1:4820/#opportunity'); await p.mouse.move(5, 5); await p.mouse.move(8, 8);
  await p.waitForFunction(() => window.altioraStage && altioraStage.ready); await p.mouse.wheel(0, 100);
  await p.waitForFunction(() => altioraStage.motion.x === 4); await p.waitForTimeout(1200);
  console.log(await p.evaluate(() => [...document.querySelector('.stamp').children].map((e) => [e.tagName, e.className, e.getAttribute('style'), getComputedStyle(e).display, getComputedStyle(e).opacity, getComputedStyle(e).visibility, JSON.stringify(e.getBoundingClientRect())].join(' '))));
  await p.locator('.stamp').screenshot({ path: process.argv[2] + '-1.png' });
  await p.evaluate(() => document.querySelector('.stamp canvas').remove()); await p.waitForTimeout(400);
  await p.locator('.stamp').screenshot({ path: process.argv[2] + '-2.png' });
  await b.close();
})();
