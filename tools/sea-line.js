const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage();
  await p.goto('http://127.0.0.1:4806/'); await p.waitForTimeout(1500);
  console.log(await p.evaluate(() => [...document.querySelectorAll('.sea, .foot, .page, .team')].map((e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return `${e.className} ${[b.x, b.y, b.width, b.height]} size ${s.backgroundSize} pos ${s.backgroundPosition} rep ${s.backgroundRepeat} ${s.backgroundImage.slice(0, 90)}`; }).join('\n')));
  await b.close();
})();
