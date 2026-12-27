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
  last = Date.now();
  while (open.size || Date.now() - last < 500) { expect(Date.now() - from < 30000, at + ' is still loading: ' + open.size); await page.waitForTimeout(50); }
  return { page, all };
}

run(async (browser) => {
  const log = {}, saves = cfg.saves, extra = (r) => ['Font', 'Media'].includes(r.type) || (r.type === 'Image' && !r.url.includes('/logo-mask.'));
  await Promise.all([390, 1440].map(async (width) => {
    const v = await visit(browser, { width, name: saves ? 'light-' : '', options: { context: saves ? { extraHTTPHeaders: { 'Save-Data': 'on' } } : {} } });
    const todo = cfg.pages.slice(), lines = {}, { page } = v;
    const work = async () => {
      for (let at = todo.shift(); at; at = todo.shift()) {
        const { page: tab, all } = await load(v.ctx, at), first = all.slice(), what = `${saves ? 'Save-Data' : 'full'} ${width} ${at}`;
        const icon = await tab.evaluate(async () => { const url = document.querySelector('link[rel=icon]').href; return { url, size: (await (await fetch(url)).blob()).size, type: 'the tab icon' }; });
        if (!first.some((r) => r.url === icon.url)) first.push(icon);
        const total = first.reduce((a, r) => a + r.size, 0);
        lines[at] = [what + KB(total)].concat(first.map((r) => `  ${KB(r.size)} ${r.type.padEnd(10)} ${r.url.replace(cfg.base, '')}`));
        if (total > cfg.limit) out.problems.push(`${what} takes ${KB(total)}`);
        if (saves) {
          if (first.some(extra)) out.problems.push(what + ' asked for ' + first.filter(extra).map((r) => r.url).join(' '));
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
    const faces = (where) => page.$$eval(where + ' .avatar', (as) => as.map((a) => { const i = a.querySelector('img'); return !!i && !!i.offsetParent && i.naturalWidth > 0; }));
    await v.step('the Team page', async () => {
      await page.goto(cfg.base + '/team/'); await page.waitForLoadState('networkidle');
      const now = (await faces('.system')).filter(Boolean).length, below = (await faces('.member')).filter(Boolean).length;
      expect(saves ? now + below === 0 : now > 1 && now < cfg.people && below < cfg.people, 'at first it shows ' + now + ' pictures, and ' + below + ' in the list');
      await v.shot('team-pictures'); await v.axe('team-pictures');
      if (saves) expect((await page.innerText('.member .avatar')).trim() === 'S', 'no letter stands in for the picture');
      else {
        for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 500); await page.waitForTimeout(60); }
        await page.waitForLoadState('networkidle');
        for (const where of ['.system', '.member']) expect((await faces(where)).every(Boolean), 'pictures are still missing in ' + where + ': ' + await faces(where));
      }
      await page.locator('.profile-link').nth(2).click();
      await page.waitForFunction(() => { const i = document.querySelector('dialog.profile .avatar img'); return i && i.naturalWidth === 512; }, null, { timeout: 3000 });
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
