const { open } = require('./three.js');
(async () => {
  const b = await open('chromium');
  for (const [w, h, name] of [[1440, 900, 'w'], [390, 664, 't']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', ...(w < 700 ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
    await p.goto('http://127.0.0.1:4820/'); await p.waitForTimeout(1200);
    await p.evaluate(() => document.querySelector('.cards').scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(900);
    await p.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/cmp/cards-${name}.png` });
    console.log(await p.evaluate(() => JSON.stringify([...document.querySelectorAll('.cards > *, .cards li')].slice(0, 6).map((e) => [e.className, e.outerHTML.slice(0, 420), Object.values(e.getBoundingClientRect().toJSON()).slice(0, 4).map(Math.round)]))));
  }
  await b.close();
})();
