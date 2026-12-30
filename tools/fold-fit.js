const three = require('./three.js');
const base = process.env.BASE || 'http://127.0.0.1:4806', out = '/tmp/claude-0/s/060437587266/scratchpad/runs/';
(async () => {
  for (const engine of (process.argv[2] || 'chromium,webkit,firefox').split(',')) for (const [size, lang, n] of (process.argv[3] || '1440x900::0,1366x641::1,390x844::0,1440x900:ar:1,390x844:ar:2').split(',').map((v) => v.split(':'))) {
    const [width, height] = size.split('x').map(Number), browser = await three.open(engine), page = await (await browser.newContext({ viewport: { width, height } })).newPage();
    await page.addInitScript(() => { const run = Element.prototype.animate; Element.prototype.animate = function (k, o) { const a = run.call(this, k, o); if (this.classList.contains('door') && k.opacity && k.opacity[0] === 1 && o.duration === 150) { a.pause(); a.currentTime = 0; window.held = true; } return a; }; const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => (window.held && ms === 160 ? 0 : wait(f, ms, ...a)); });
    await page.goto(base + (lang ? '/' + lang : '') + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.altioraStage);
    await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
    await page.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && document.documentElement.classList.contains('stocked'), null, { timeout: 60000 });
    await page.evaluate(() => altioraStage.lift()); await page.waitForFunction(() => document.documentElement.classList.contains('lifted'), null, { timeout: 60000 });
    await page.evaluate((n) => { const c = document.querySelectorAll('.cards .print')[n]; c.scrollIntoView({ block: 'center', behavior: 'instant' }); }, +n); await page.waitForTimeout(700);
    await page.evaluate((n) => { document.querySelectorAll('.cards .print')[n].click(); }, +n);
    await page.waitForFunction(() => /programmes\/./.test(location.pathname) && !altioraPassage.goal && !altioraPassage.moving && altioraPassage.ways[0].state === 'off', null, { timeout: 30000 }); await page.waitForTimeout(500);
    await page.evaluate(() => { setTimeout(() => history.back(), 0); });
    await page.waitForFunction(() => window.held, null, { timeout: 30000 }); await page.waitForTimeout(400);
    const clip = await page.evaluate((n) => { const b = document.querySelectorAll('.cards .print')[n].getBoundingClientRect(); return { x: Math.ceil(b.x) + 1, y: Math.ceil(b.y) + 1, width: Math.floor(b.width) - 3, height: Math.floor(b.height) - 3 }; }, +n);
    await page.addStyleTag({ content: '.print small,.print h3{visibility:hidden!important}' }); await page.waitForTimeout(150);
    await page.screenshot({ path: out + 'fold-door.png', clip }); await page.addStyleTag({ content: '.cover.door{visibility:hidden!important}' }); await page.waitForTimeout(250);
    await page.screenshot({ path: out + 'fold-card.png', clip });
    console.log(engine, size, lang || 'en', 'card ' + n, require('child_process').execFileSync('/tmp/claude-0/s/060437587266/scratchpad/venv/bin/python', ['/tmp/claude-0/s/060437587266/scratchpad/tools/affine.py', out + 'fold-card.png', out + 'fold-door.png']).toString().trim());
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
