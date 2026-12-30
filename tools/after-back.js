const { open } = require('./three.js');
(async () => {
  const b = await open(process.argv[2] || 'chromium'), p = await (await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.waitForFunction(() => window.altioraPassage);
  await p.evaluate(() => document.getElementById('o-cern-beamline-for-schools-2027').scrollIntoView({ block: 'start', behavior: 'instant' })); await p.waitForTimeout(500);
  await p.screenshot({ path: '/tmp/claude-0/s/060437587266/scratchpad/passage/before-tap.png' });
  await p.tap('#t-cern-beamline-for-schools-2027'); await p.waitForTimeout(1800);
  await p.evaluate(() => history.back()); await p.waitForTimeout(1800);
  console.log(await p.evaluate(() => [document.activeElement.id, document.activeElement.matches(':focus-visible'), scrollY]));
  await p.screenshot({ path: '/tmp/claude-0/s/060437587266/scratchpad/passage/after-back.png' });
  await b.close();
})();
