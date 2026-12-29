const { open } = require('/tmp/claude-0/s/060437587266/scratchpad/tools/three.js');
const [name = 'starter', engine = 'chromium'] = process.argv.slice(2), base = 'http://127.0.0.1:4900';
(async () => {
  const browser = await open(engine), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const fresh = async (w, h, touch) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, ...(engine === 'firefox' ? {} : { isMobile: touch }) }), page = await ctx.newPage(); page.on('pageerror', (e) => console.log('ERR', String(e))); await page.goto(`${base}/designs/${name}/`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }); await page.evaluate(() => { window.log = []; const f = () => { log.push([performance.now(), __motion.x]); requestAnimationFrame(f); }; f(); }); return page; };
  const at = (page) => page.evaluate(() => +__motion.x.toFixed(3)), say = (...a) => console.log(engine.padEnd(9), ...a);
  let page = await fresh(1440, 900, false);
  await page.mouse.move(700, 450);
  await page.mouse.wheel(0, 100); await wait(2600); say('one notch', await at(page));
  await page.mouse.wheel(0, 100); await wait(320); await page.mouse.wheel(0, 100); await wait(3600); say('two more, 320 ms apart', await at(page));
  await page.mouse.wheel(0, -100); await wait(350); await page.mouse.wheel(0, 100); await wait(3000); say('back, then forward in the middle', await at(page));
  await page.keyboard.press('Home'); await wait(4000); say('Home', await at(page));
  await page.keyboard.press('ArrowDown'); await wait(300); await page.keyboard.press('ArrowDown'); await wait(300); await page.keyboard.press('ArrowDown'); await wait(4000); say('three keys, 300 ms apart', await at(page));
  for (let i = 0; i < 12; i++) page.mouse.wheel(0, -120); await wait(2500); say('a hard spin up', await at(page));
  const first = await page.evaluate(async () => { __free(); __motion.go(0); __motion.x = 0; __motion.v = 0; log.length = 0; await new Promise((r) => setTimeout(r, 100)); const t = performance.now(); dispatchEvent(new WheelEvent('wheel', { deltaY: 100, cancelable: true })); await new Promise((r) => setTimeout(r, 400)); return log.filter((l) => l[0] >= t - 20).slice(0, 5).map((l) => [Math.round(l[0] - t), +l[1].toFixed(4)]); }); say('first frames after a push [ms, position]', JSON.stringify(first));
  await page.context().close();
  if (engine === 'chromium') {
    page = await fresh(390, 844, true);
    const cdp = await page.context().newCDPSession(page), t0 = Date.now() / 1000;
    const swipe = async (dy, ms, y = 600) => { const n = Math.max(2, Math.round(ms / 16)), s = Date.now() / 1000; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y }], timestamp: s }); for (let i = 1; i <= n; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: y + dy * i / n }], timestamp: s + ms * i / n / 1000 }); await wait(ms / n); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: s + ms / 1000 + .004 }); };
    await swipe(-30, 90); await wait(2600); say('swipe of 30 px', await at(page));
    await swipe(-160, 120); await wait(130); await swipe(-160, 120); await wait(3500); say('two swipes, 250 ms apart', await at(page));
    await swipe(200, 300, 300); await wait(3000); say('one swipe back', await at(page));
    await swipe(-400, 900); await wait(3000); say('slow long drag forward', await at(page));
    await swipe(900, 200, 10); await wait(3500); say('one huge swipe back', await at(page));
    await page.context().close();
  }
  await browser.close();
})().catch((e) => { console.log('FAILED', engine, String(e).slice(0, 1500)); process.exit(1); });
