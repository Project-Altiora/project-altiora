const { open } = require('./three.js');
(async () => {
  const b = await open(process.argv[2] || 'chromium'), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...(process.argv[2] === 'firefox' ? {} : { isMobile: true }) }), p = await ctx.newPage(), base = process.env.BASE || 'http://127.0.0.1:4806';
  const say = async (what) => console.log(what.padEnd(34), await p.evaluate(() => document.querySelector('.dock .place').textContent.trim() + ' | ' + location.pathname + location.hash + ' | goal ' + (window.altioraHeader ? altioraHeader.state.goal : '-')));
  const start = async (path) => { await p.goto('about:blank'); await p.goto(base + path, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(300); await say('loaded ' + path); await p.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 }))); await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraHeader, null, { timeout: 60000 }); await p.waitForTimeout(700); await say('  with the glass'); };
  const go = async (s) => { await p.evaluate((s) => document.querySelector(s).click(), s); await p.waitForTimeout(150); await p.waitForFunction(() => !altioraPassage.moving && altioraPassage.cloud.state === 'off'); await p.waitForTimeout(400); await say('  after pressing ' + s); };
  await start('/#health'); await p.waitForFunction(() => altioraStage.ready); for (const n of [2, 3, 2, 1, 0]) { await p.evaluate((n) => altioraStage.go(n), n); await p.waitForFunction((n) => altioraStage.motion.x === n && !altioraStage.motion.v, n); await p.waitForTimeout(300); await say('  stage ' + n); }
  await p.evaluate(() => altioraStage.lift()); await p.waitForTimeout(900); await say('  the page under the film');
  await start('/team/'); await go('footer a[href$="opportunities/"]'); await go('footer a[href$="help/"]'); await go('footer a[href$="privacy/"]'); await go('.menu-box a[href$="start/"]'); await go('.menu-box a[href$="#knowledge"]'); await p.evaluate(() => history.back()); await p.waitForTimeout(2600); await say('  Back');
  await start('/opportunities/'); await start('/programmes/global-health-literacy/');
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
