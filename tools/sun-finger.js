const { open } = require('./three.js');
(async () => {
  const b = await open('chromium');
  for (const [size, path, lang] of [['844x390', '/#health', ''], ['844x390', '/ar/#health', ''], ['844x390', '/team/', ''], ['390x844', '/#health', ''], ['390x844', '/team/', ''], ['390x844', '/ur/team/', '']]) {
    const [w, h] = size.split('x').map(Number), ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
    p.on('pageerror', (e) => console.log('error', e.message));
    await p.goto('http://127.0.0.1:4806' + path, { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
    await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraHeader, null, { timeout: 60000 });
    if (path.includes('#')) await p.waitForFunction(() => altioraStage.ready, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    const sun = () => p.evaluate(() => { const s = altioraHeader.state, d = document.querySelector('.dock').getBoundingClientRect(); return { x: d.left + s.at, y: d.top + d.height / 2, goal: s.goal, stops: s.stops.map((v) => Math.round(d.left + v)), place: document.querySelector('.dock .place').textContent.trim(), film: window.altioraStage && !altioraStage.away ? altioraStage.motion.x : null, at: location.pathname + location.hash, scroll: Math.round(scrollY), menu: document.querySelector('.dock .menu').open }; });
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }], timestamp: Date.now() / 1000 });
    const a = await sun(), to = a.goal + (a.goal > 3 ? -2 : 1), end = a.stops[to];
    await touch('touchStart', a.x, a.y);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', a.x + (end - a.x) * i / 10, a.y - i * .6); await p.waitForTimeout(16); }
    await p.waitForTimeout(300); const held = await sun();
    await touch('touchEnd'); await p.waitForTimeout(3200); const after = await sun();
    console.log(size, path, '\n  before', JSON.stringify(a), '\n  held  ', JSON.stringify(held), '\n  after ', JSON.stringify(after));
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
