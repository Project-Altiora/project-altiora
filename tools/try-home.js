const { open } = require('./three.js');
const engine = process.argv[2] || 'chromium', only = process.argv[3] ? new RegExp(process.argv[3]) : null, url = process.env.URL_ || 'http://127.0.0.1:4820/';
(async () => {
  const browser = await open(engine), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let bad = 0;
  const ok = (name, got, want) => { const same = JSON.stringify(got) === JSON.stringify(want); if (!same) bad++; console.log(engine.padEnd(9), same ? 'ok  ' : 'BAD ', name, JSON.stringify(got), same ? '' : 'wanted ' + JSON.stringify(want)); };
  const fresh = async (w, h, touch, hash = '') => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, ...(engine === 'firefox' ? {} : { isMobile: touch }) }), page = await ctx.newPage();
    page.on('pageerror', (e) => { bad++; console.log('ERR', String(e).slice(0, 400)); });
    await page.addInitScript(() => { Object.defineProperty(window, 'lid', { get: () => window.altioraStage }); });
    await page.goto(url + hash); await ready(page); return page;
  };
  const ready = async (page) => { await page.mouse.move(5, 5); await page.mouse.move(8, 8); await page.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 90000 }); await page.evaluate(() => { altioraStage.state.ratio = 0.2; altioraStage.wake(); }); await wait(500); };
  const rest = async (page) => { await wait(300); for (let last = '', same = 0; same < 3;) { const now = await page.evaluate(() => { const m = altioraStage.motion; return m.x !== m.to || m.v ? 'moving' + Math.random() : String(m.x + ',' + scrollY); }); same = now === last ? same + 1 : 0; last = now; await wait(110); } };
  const at = (page) => page.evaluate(() => [+lid.motion.x.toFixed(2), Math.round(scrollY) > 2]);
  const run = async (name, f) => { if (!only || only.test(name)) await f(); };
  await run('wheel', async () => {
    const page = await fresh(1440, 900, false);
    await page.mouse.move(700, 450);
    await page.mouse.wheel(0, 100); await rest(page); ok('one notch', await at(page), [1, false]);
    await page.mouse.wheel(0, 100); await wait(320); await page.mouse.wheel(0, 100); await rest(page); ok('two notches 320 ms apart', await at(page), [3, false]);
    for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 120); await wait(12); } await rest(page); ok('a hard spin at Opportunity', await at(page), [4, false]);
    await page.mouse.wheel(0, 300); await wait(600); ok('the next notch scrolls the page', await at(page), [4, true]);
    await page.evaluate(() => scrollTo(0, 900)); await wait(300);
    for (let i = 0; i < 24; i++) { await page.mouse.wheel(0, -120); await wait(16); } await wait(900); ok('a long spin up ends at the letter', await at(page), [4, false]);
    await page.mouse.wheel(0, -100); await rest(page); ok('a new notch up brings the film back', await at(page), [3, false]);
    await page.mouse.wheel(0, 100); await wait(330); await page.mouse.wheel(0, 240); await rest(page); ok('two quick notches: letter, then on', await at(page), [4, true]);
    await page.context().close();
  });
  await run('keys', async () => {
    const page = await fresh(1440, 900, false);
    for (let i = 0; i < 4; i++) { await page.keyboard.press('PageDown'); await wait(350); } await rest(page); ok('four PageDown', await at(page), [4, false]);
    await page.keyboard.press('PageDown'); await wait(700); ok('the fifth scrolls the page', await at(page), [4, true]);
    await page.keyboard.press('PageUp'); await wait(700); ok('PageUp goes back to the letter', await at(page), [4, false]);
    await page.keyboard.press('PageUp'); await rest(page); ok('PageUp again brings the film', await at(page), [3, false]);
    await page.keyboard.press('Home'); await rest(page); ok('Home', await at(page), [0, false]);
    await page.keyboard.press('End'); await rest(page); ok('End goes to the end of the page', await at(page), [4, true]);
    await page.context().close();
  });
  await run('others', async () => {
    let page = await fresh(1440, 900, false);
    await page.evaluate(() => scrollTo(0, 700)); await wait(700); ok('the scrollbar opens the page', await at(page), [4, true]);
    await page.click('.nav a[data-scene=health]'); await rest(page); ok('Health from deep in the page', await at(page), [1, false]);
    ok('address', await page.evaluate(() => location.hash), '#health');
    await page.click('.nav a[data-scene=opportunity]'); await rest(page); await page.evaluate(() => history.back()); await rest(page); ok('Back', [(await at(page))[0], await page.evaluate(() => location.hash)], [1, '#health']);
    await page.focus('footer a'); await wait(900); ok('focus on a link far below', await at(page), [4, true]);
    await page.evaluate(() => document.querySelector('.knowledge a').focus()); await rest(page); ok('focus on a link in Knowledge', await at(page), [2, false]);
    await page.context().close();
    page = await fresh(1440, 900, false, '#knowledge'); ok('opened at #knowledge', await at(page), [2, false]);
    await page.keyboard.press('ArrowDown'); await wait(200); await page.keyboard.press('ArrowDown'); await rest(page); await page.reload(); await ready(page); ok('reload at the letter', await at(page), [4, false]);
    await page.evaluate(() => scrollTo(0, 800)); await wait(400); await page.reload(); await ready(page); ok('reload far below', await at(page), [4, true]);
    await page.context().close();
  });
  if (engine === 'chromium') await run('touch', async () => {
    const page = await fresh(390, 844, true), cdp = await page.context().newCDPSession(page);
    const swipe = async (dy, ms, y = 600) => { const n = Math.max(2, Math.round(ms / 16)), s = Date.now() / 1000; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y }], timestamp: s }); for (let i = 1; i <= n; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: y + dy * i / n }], timestamp: s + ms * i / n / 1000 }); await wait(ms / n); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: s + ms / 1000 + .004 }); };
    await swipe(-30, 90); await rest(page); ok('swipe of 30 px', await at(page), [1, false]);
    await swipe(-160, 120); await wait(130); await swipe(-160, 120); await rest(page); ok('two swipes 250 ms apart', await at(page), [3, false]);
    await swipe(-300, 160); await rest(page); ok('swipe to the letter', await at(page), [4, false]);
    await swipe(-300, 160); await rest(page); ok('the next swipe scrolls the page', await at(page), [4, true]);
    await swipe(500, 160, 200); await rest(page); ok('a hard swipe back ends at the letter', await at(page), [4, false]);
    await swipe(160, 160, 300); await rest(page); ok('one more pulls the film down', await at(page), [3, false]);
    await swipe(-160, 120); await wait(200); await swipe(-300, 120); await rest(page); ok('two quick swipes: letter, then on', await at(page), [4, true]);
    await page.context().close();
  });
  console.log(engine, bad ? bad + ' BAD' : 'all fine');
  await browser.close();
})().catch((e) => { console.log('FAILED', engine, String(e).slice(0, 1500)); process.exit(1); });
