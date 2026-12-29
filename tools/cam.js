const { chromium } = require('playwright');
const SIZES = { wide: [1440, 900], tall: [390, 844] };
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const wait = (ms) => new Promise((go) => setTimeout(go, ms));

const STEP = (ms) => {
  const seen = (window.__seen ||= new WeakMap());
  for (const a of document.getAnimations()) {
    if (a.timeline !== document.timeline) continue;
    if (!seen.has(a)) { seen.set(a, Math.min(a.currentTime || 0, 40)); a.pause(); }
    const t = seen.get(a) + ms;
    seen.set(a, t);
    const end = a.effect ? a.effect.getComputedTiming().endTime : 0;
    if (t >= end) { try { a.finish(); } catch { a.currentTime = t; } } else a.currentTime = t;
  }
};

async function board(browser, name, pictures, columns, wide) {
  const w = Math.round(wide / columns) - 8, page = await browser.newPage({ viewport: { width: wide, height: 400 } });
  await page.setContent('<body style="margin:4px;background:#222;display:flex;flex-wrap:wrap;gap:8px;font:12px sans-serif;color:#fff">' + pictures.map(([label, data]) => `<div><div>${label}</div><img style="width:${w}px;display:block" src="data:image/jpeg;base64,${data}"></div>`).join('') + '</body>');
  await page.waitForTimeout(60);
  await page.screenshot({ path: name, type: 'jpeg', quality: 74, fullPage: true });
  await page.close();
}

async function visit(options, work) {
  const { url, size = 'wide', reduced = false, touch = size === 'tall', context: more = {}, args = [], init } = options;
  const browser = await chromium.launch({ args: [...GL, ...args] });
  const errors = [];
  try {
    const [width, height] = Array.isArray(size) ? size : SIZES[size];
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: reduced ? 'reduce' : 'no-preference', ...more });
    const page = await context.newPage();
    if (init) await page.addInitScript(init);
    page.on('pageerror', (e) => errors.push('error: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text() + ' ' + (m.location().url || '')); });
    await page.goto(url, { waitUntil: 'load' });
    const cdp = await context.newCDPSession(page);
    const film = async () => {
      await page.evaluate(() => dispatchEvent(new Event('pointermove')));
      await page.waitForFunction(() => !document.documentElement.classList.contains('film') || document.querySelector('canvas.shown'), null, { timeout: 40000 });
      await page.waitForTimeout(1200);
    };
    const sheet = async (name, action, { step = 120, frames = 9, columns = 3, wide = 1440, before = false } = {}) => {
      await page.clock.install().catch(() => {});
      await page.clock.pauseAt(new Date(Date.now() + 50)).catch(() => {});
      const pictures = [];
      const shot = async (label) => pictures.push([label, (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 72 })).data]);
      if (before) await shot('before');
      await action(page);
      for (let i = 0; i < frames; i++) {
        await page.clock.runFor(step).catch(() => {});
        await page.evaluate(STEP, step).catch(() => {});
        await shot((i + 1) * step + ' ms');
      }
      await page.clock.resume().catch(() => {});
      await page.evaluate(() => document.getAnimations().forEach((a) => a.playState === 'paused' && a.timeline === document.timeline && a.play())).catch(() => {});
      await board(browser, name, pictures, columns, wide);
    };
    const cast = async (name, action, { ms = 1500, frames = 12, columns = 4, wide = 1440 } = {}) => {
      const taken = [], take = (f) => { taken.push([f.metadata.timestamp, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); };
      cdp.on('Page.screencastFrame', take);
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 64, maxWidth: width, maxHeight: height });
      await page.waitForTimeout(150);
      const from = taken.length ? taken[taken.length - 1][0] : 0;
      await action(page);
      await page.waitForTimeout(ms);
      await cdp.send('Page.stopScreencast');
      cdp.off('Page.screencastFrame', take);
      const live = taken.filter(([t]) => t >= from), n = Math.min(frames, live.length);
      const pick = [...new Set(Array.from({ length: n }, (_, i) => live[Math.round(i * (live.length - 1) / Math.max(1, n - 1))]))];
      await board(browser, name, pick.map(([t, d]) => [Math.round((t - from) * 1000) + ' ms', d]), columns, wide);
      return live.length;
    };
    const still = (name) => page.screenshot({ path: name, type: 'jpeg', quality: 76 });
    const result = await work({ page, context, browser, cdp, errors, film, sheet, cast, still, wait });
    if (errors.length) console.log('ERRORS\n' + [...new Set(errors)].slice(0, 12).join('\n'));
    return result;
  } finally {
    await browser.close().catch(() => {});
  }
}
module.exports = { visit, SIZES, wait, GL, board, STEP };
