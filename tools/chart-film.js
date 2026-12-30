const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
(async () => {
  const [out, size, query = 'science', path = 'opportunities/'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), touch = width < 900, dir = `/tmp/claude-0/s/060437587266/scratchpad/runs/chart-${process.pid}`;
  const at = (process.env.AT || '0,80,160,280,400,600,900,1300,1900').split(',').map(Number), files = [];
  require('fs').mkdirSync(dir, { recursive: true });
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width, height }, ...(touch ? { isMobile: true, hasTouch: true } : {}) })).newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  const hold = (name) => p.evaluate((n) => { window.held = window.held || {}; }, name);
  const snaps = async (label, start) => {
    for (const t of at) {
      await p.evaluate((t) => { for (const a of document.getAnimations()) { if (!a.held) { a.held = true; a.zero = a.startTime ?? document.timeline.currentTime; a.pause(); } a.currentTime = Math.max(0, t); } }, t);
      await p.waitForTimeout(60);
      const f = `${dir}/${label}-${String(t).padStart(4, '0')}.png`;
      await p.screenshot({ path: f });
      files.push(f);
    }
    await p.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch {} }));
  };
  await p.goto('http://127.0.0.1:' + (process.env.PORT || 4806) + '/' + path);
  await p.waitForSelector('.chart');
  if (process.env.SCROLL) await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +process.env.SCROLL);
  if (!process.env.SKIP) await snaps('a');
  await p.waitForTimeout(2800);
  if (query) {
    await p.focus('#q', { preventScroll: true });
    if (process.env.SCROLL) await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +process.env.SCROLL);
    await p.evaluate((q) => { const i = document.getElementById('q'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); return new Promise((r) => { const c = document.querySelector('.chart'), o = new MutationObserver(() => { o.disconnect(); requestAnimationFrame(r); }); o.observe(c.querySelector('.thread'), { childList: true }); }); }, query);
    await snaps('b');
  }
  await b.close();
  execFileSync('node', ['/tmp/claude-0/s/060437587266/scratchpad/tools/sheet.js', out, process.env.COLS || '3', ...files]);
  console.log(files.length, 'pictures');
})();
