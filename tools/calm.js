const { chromium } = require('playwright');
const { GL } = require('./cam.js');
const [,, base] = process.argv;
const wait = (ms) => new Promise((go) => setTimeout(go, ms));
const LOOK = () => {
  const mid = [...document.querySelectorAll('.scene,.page section')].find((s) => { const b = s.getBoundingClientRect(); return b.top <= innerHeight * .455 && b.bottom > innerHeight * .455 && getComputedStyle(s).display !== 'none'; });
  const marks = [...document.querySelectorAll('.nav a')].filter((a) => a.classList.contains('here')).map((a) => a.textContent.trim());
  return { film: document.documentElement.classList.contains('film'), y: Math.round(scrollY), mid: mid && mid.className, part: mid && mid.dataset.part, marks: marks.join(), hash: location.hash };
};
(async () => {
  const browser = await chromium.launch({ args: GL });
  for (const name of ['', 'health', 'knowledge', 'opportunity']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(base + (name && '#' + name));
    await page.waitForLoadState('load');
    await wait(1500);
    const film = await page.evaluate(LOOK);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await wait(2500);
    const calm = await page.evaluate(LOOK);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await wait(2500);
    const again = await page.evaluate(LOOK);
    console.log('#' + name, '\n  film ', JSON.stringify(film), '\n  calm ', JSON.stringify(calm), '\n  again', JSON.stringify(again));
    await context.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
