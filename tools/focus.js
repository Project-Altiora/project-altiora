const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.goto(process.argv[2]); await p.waitForTimeout(700);
  await p.evaluate(() => scrollTo(0, 700)); await p.waitForTimeout(500);
  for (const k of ['Tab', 'Tab', 'Tab']) { await p.keyboard.press(k); await p.waitForTimeout(500); console.log(await p.evaluate(() => [document.activeElement.className, document.activeElement.textContent.trim().slice(0, 20), scrollY, document.querySelector('.bar').style.getPropertyValue('--slim')].join(' | '))); }
  await b.close();
})();
