const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const KB = (n) => (n / 1000).toFixed(1).padStart(6) + ' KB';

async function load(ctx, at) {
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), got = {}, all = [], open = new Set(), from = Date.now();
  let last = from;
  const note = (way) => (e) => { open[way](e.requestId); last = Date.now(); };
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  cdp.on('Network.requestWillBeSent', note('add')); cdp.on('Network.loadingFinished', note('delete')); cdp.on('Network.loadingFailed', note('delete'));
  cdp.on('Network.responseReceived', (e) => { got[e.requestId] = { url: e.response.url, type: e.type, size: 0 }; });
  cdp.on('Network.loadingFinished', (e) => { const r = got[e.requestId]; if (r && r.url.startsWith('http')) { r.size = e.encodedDataLength; all.push(r); } });
  await page.goto(cfg.base + at);
  await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length, null, { polling: 50 });
  const quiet = async () => { last = Date.now(); while (open.size || Date.now() - last < 500) { expect(Date.now() - from < 60000, at + ' is still loading: ' + open.size); await page.waitForTimeout(50); } };
  await quiet();
  const first = all.slice();
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await quiet();
  return { page, first, touched: all.slice(first.length) };
}

run(async (browser) => {
  const log = {}, saves = cfg.saves, extra = (r) => ['Font', 'Media'].includes(r.type) || (r.type === 'Image' && !r.url.includes('/logo-mask.'));
  await Promise.all([390, 1440].map(async (width) => {
    const v = await visit(browser, { width, name: saves ? 'light-' : '', options: { context: saves ? { extraHTTPHeaders: { 'Save-Data': 'on' } } : {} } });
    const todo = cfg.pages.slice(), lines = {}, { page } = v;
    const work = async () => {
      for (let at = todo.shift(); at; at = todo.shift()) {
        const { page: tab, first, touched } = await load(v.ctx, at), what = `${saves ? 'Save-Data' : 'full'} ${width} ${at}`;
        const icon = await tab.evaluate(async () => { const url = document.querySelector('link[rel=icon]').href; return { url, size: (await (await fetch(url)).blob()).size, type: 'the tab icon' }; });
        if (!first.some((r) => r.url === icon.url)) first.push(icon);
        const sum = (list) => list.reduce((a, r) => a + r.size, 0), total = sum(first), glass = total + sum(touched), line = (r) => `  ${KB(r.size)} ${r.type.padEnd(10)} ${r.url.replace(cfg.base, '')}`;
        lines[at] = [`${what}${KB(total)}, and${KB(glass)} once a hand has moved`].concat(first.map(line), touched.map((r) => line(r) + ' (later)'));
        if (glass > cfg.limit) out.problems.push(`${what} takes ${KB(total)}, and ${KB(glass)} with the glass`);
        if (saves) {
          const asked = first.concat(touched).filter(extra);
          if (asked.length) out.problems.push(what + ' asked for ' + asked.map((r) => r.url).join(' '));
          for (const w of [width, 320]) {
            await tab.setViewportSize({ width: w, height: 900 });
            const over = await tab.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            if (over > 0) out.problems.push(`${what} scrolls sideways by ${over}px at ${w}`);
          }
        }
        await tab.close();
      }
    };
    await Promise.all(Array.from({ length: 6 }, work));
    log[width] = cfg.pages.flatMap((at) => lines[at] || []);
    if (!cfg.more) {
      await page.goto(cfg.base + cfg.pages[0]); await v.axe('weight-translated');
      return v.close();
    }
    const faces = () => page.$$eval('.member .avatar', (as) => as.map((a) => { const i = a.querySelector('img'); return !!i && !!i.offsetParent && i.naturalWidth > 0; }));
    await v.step('the Team page', async () => {
      await page.goto(cfg.base + '/team/'); await page.waitForLoadState('networkidle');
      const now = (await faces()).filter(Boolean).length;
      expect(saves ? now === 0 : now > 1, 'at first it shows ' + now + ' pictures');
      if (!saves) expect(await page.$$eval('.member .avatar img', (all) => all.every((i) => i.loading === 'lazy')), 'pictures further down do not wait');
      await v.shot('team-pictures'); await v.axe('team-pictures');
      if (saves) expect((await page.innerText('.member .avatar')).trim() === 'S', 'no letter stands in for the picture');
      else {
        for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 500); await page.waitForTimeout(60); }
        await page.waitForLoadState('networkidle');
        expect((await faces()).every(Boolean), 'pictures are still missing further down: ' + await faces());
      }
      await page.locator('.profile-link').nth(2).click();
      await page.waitForFunction(() => { const i = document.querySelector('dialog.profile[open] .p-large'); return i && i.naturalWidth === 512; }, null, { timeout: 5000 });
    });
    for (const [name, at] of [['start', '/start/'], ['programme', '/programmes/global-health-literacy/'], ['finder', '/opportunities/']]) await v.step(name, async () => {
      await page.goto(cfg.base + at); await v.shot('weight-' + name); await v.axe('weight-' + name);
    });
    await v.close();
  }));
  out.data.log = log[390].concat(log[1440]);
  if (!cfg.more) return;
  const still = await visit(browser, { width: 1440, name: 'no-script-', options: { context: { javaScriptEnabled: false } } });
  await still.page.goto(cfg.base + '/team/');
  if (await still.page.locator('.member .avatar img:visible').count() !== cfg.people) out.problems.push('without scripts the pictures are hidden');
  await still.close();
});
