const { cfg, out, expect, visit, run, settled } = require('./browser_kit.js');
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

const face = (r) => /\/p\d+-(128|512)\./.test(r.url);
const blind = () => {
  const context = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return kind.startsWith('webgl') ? null : context.call(this, kind, ...more); };
};

run(async (browser) => {
  const log = {}, saves = cfg.saves, extra = (r) => ['Font', 'Media'].includes(r.type) || (r.type === 'Image' && !r.url.includes('/logo-mask.'));
  await Promise.all([390, 1440].map(async (width) => {
    const v = await visit(browser, { width, name: saves ? 'light-' : '', options: { context: saves ? { extraHTTPHeaders: { 'Save-Data': 'on' } } : {} } });
    const todo = cfg.pages.slice(), lines = {}, { page } = v, weighing = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2, ...(saves ? { extraHTTPHeaders: { 'Save-Data': 'on' } } : {}) });
    await weighing.addInitScript(blind);
    const work = async () => {
      for (let at = todo.shift(); at; at = todo.shift()) {
        const { page: tab, first, touched } = await load(weighing, at), what = `${saves ? 'Save-Data' : 'full'} ${width} ${at}`;
        const icon = await tab.evaluate(async () => { const url = document.querySelector('link[rel=icon]').href; return { url, size: (await (await fetch(url)).blob()).size, type: 'the tab icon' }; });
        if (!first.some((r) => r.url === icon.url)) first.push(icon);
        const sum = (list) => list.reduce((a, r) => a + r.size, 0), total = sum(first), glass = total + sum(touched.filter((r) => !face(r))), later = sum(touched.filter(face)), line = (r) => `  ${KB(r.size)} ${r.type.padEnd(10)} ${r.url.replace(cfg.base, '')}`;
        lines[at] = [`${what}${KB(total)}, and${KB(glass)} once a hand has moved` + (later ? `, and${KB(later)} of further portraits` : '')].concat(first.map(line), touched.map((r) => line(r) + ' (later)'));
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
    await weighing.close();
    log[width] = cfg.pages.flatMap((at) => lines[at] || []);
    if (!cfg.more) {
      await page.goto(cfg.base + cfg.pages[0]); await v.axe('weight-translated');
      return v.close();
    }
    const faces = () => page.$$eval('.member .avatar', (as) => as.map((a) => {
      const i = a.querySelector('img'), b = a.getBoundingClientRect();
      return { shown: !!i && !!i.offsetParent && i.naturalWidth > 0, wide: i ? i.naturalWidth : 0, near: b.top < innerHeight + 150, most: b.top >= 0 && b.bottom <= innerHeight };
    }));
    const shown = async () => (await faces()).filter((f) => f.shown).length;
    await v.step('the Team page', async () => {
      const large = [];
      page.on('request', (r) => { if (/-512\./.test(r.url())) large.push(r.url()); });
      await page.goto(cfg.base + '/team/'); await page.waitForLoadState('networkidle');
      const now = await shown();
      expect(saves ? now === 0 : now > 1, 'at first it shows ' + now + ' pictures');
      expect(!large.length, 'large portraits come before anybody is there');
      if (!saves) expect(await page.$$eval('.member .avatar img', (all) => all.every((i) => i.loading === 'lazy')), 'pictures further down do not wait');
      await v.shot('team-pictures'); await v.axe('team-pictures');
      if (saves) expect((await page.innerText('.member .avatar')).trim() === 'S', 'no letter stands in for the picture');
      else {
        await page.mouse.move(40, 300);
        await page.waitForFunction(() => [...document.querySelectorAll('.member .avatar')].every((a) => a.getBoundingClientRect().top > innerHeight || (a.querySelector('img').offsetParent && a.querySelector('img').naturalWidth)), null, { timeout: 5000 });
        await page.mouse.wheel(0, 12); await page.waitForTimeout(250);
        const early = large.length;
        for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 12); await page.waitForTimeout(60); }
        expect(large.length <= early + 1, (large.length - early) + ' large portraits come while the page is moving');
        for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 500); await page.waitForTimeout(60); }
        await page.waitForLoadState('networkidle');
        expect((await faces()).every((f) => f.shown), 'pictures are still missing further down: ' + JSON.stringify(await faces()));
        await page.evaluate(() => scrollTo({ top: document.querySelector('.crew').offsetTop - 120, behavior: 'instant' }));
        await page.waitForFunction(() => [...document.querySelectorAll('.member .avatar')].every((a) => { const b = a.getBoundingClientRect(); return b.top < 0 || b.bottom > innerHeight || a.querySelector('img').naturalWidth === 512; }), null, { timeout: 8000 });
      }
      await page.locator('.profile-link').nth(2).click();
      await page.waitForFunction(() => { const i = document.querySelector('dialog.profile[open] .p-large'); return i && i.naturalWidth === 512; }, null, { timeout: 5000 });
    });
    await v.step('a press before the script for the portraits is there', async () => {
      await page.goto('about:blank');
      await page.route(/\/person\.\w+\.js$/, async (r) => { await new Promise((ok) => setTimeout(ok, 700)); await r.continue(); });
      await page.goto(cfg.base + '/team/'); await settled(page);
      expect(await page.evaluate(() => !window.altioraPerson), 'the script for the portraits comes before anybody is there');
      await page.locator('.profile-link').first().click();
      await page.waitForFunction(() => document.querySelector('dialog.profile[open]'), null, { timeout: 5000 });
      expect(await page.evaluate(() => location.hash) === '#synthetic-0', 'another person opened: ' + await page.evaluate(() => location.hash));
      await page.unroute(/\/person\.\w+\.js$/);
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
