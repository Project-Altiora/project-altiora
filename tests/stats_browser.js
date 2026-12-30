const { chromium } = require('playwright');

const cfg = JSON.parse(process.argv[2]);
const out = { problems: [], storage: [] };
const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const wait = ms => new Promise(r => setTimeout(r, ms));

async function context(browser, name, opts) {
  const ctx = await browser.newContext({ userAgent: opts.ua === false ? undefined : CHROME, viewport: { width: 390, height: 844 },
    extraHTTPHeaders: opts.gpc ? { 'Sec-GPC': '1' } : {} });
  if (opts.person) await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  if (opts.gpc) await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true }));
  const host = new URL(cfg.base).host;
  await ctx.route(url => url.host !== host, route => route.abort());
  return ctx;
}

async function storage(page, where) {
  const s = await page.evaluate(() => ({ cookie: document.cookie, local: localStorage.length, session: sessionStorage.length }));
  if (s.cookie || s.local || s.session) out.storage.push(where + ' ' + JSON.stringify(s));
}

async function visit(ctx, name) {
  const page = await ctx.newPage();
  page.on('pageerror', e => out.problems.push(name + ' pageerror: ' + e));
  await page.goto(cfg.base + '/');
  await wait(800);
  await page.evaluate(() => { location.hash = '#knowledge'; });
  await wait(600);
  await page.evaluate(() => { location.hash = '#opportunity'; });
  await wait(1600);
  const homeBox = page.locator('.ask input');
  if (await homeBox.isVisible()) { await homeBox.fill(cfg.secret); await wait(3000); }
  await storage(page, name + ' home');
  await page.goto(cfg.base + '/start/');
  await page.fill('#ask-q', cfg.secret);
  await wait(3000);
  await page.fill('#ask-q', '');
  await storage(page, name + ' start');
  await page.click('.tasks a.task');
  await page.waitForURL(/opportunities|volunteer|help/);
  await page.goto(cfg.base + '/opportunities/');
  if (await page.locator('#filters-toggle').isVisible()) await page.click('#filters-toggle');
  await page.locator('#filters input[name=type]').first().check({ force: true });
  await page.fill('#q', cfg.secret);
  await wait(3000);
  await storage(page, name + ' opportunities');
  await page.goto(cfg.base + '/help/');
  const opts = await page.locator('[data-help-country] option').evaluateAll(o => o.map(x => x.value).filter(Boolean));
  await page.selectOption('[data-help-country]', opts[0]);
  await wait(1500);
  await storage(page, name + ' help');
  await page.goto(cfg.base + cfg.setup);
  await wait(2500);
  const addr = await page.evaluate(() => location.href);
  if (addr.indexOf('#t=') > -1) out.problems.push('the setup key stayed in the address');
  await page.goto(cfg.base + '/privacy/');
  await wait(300);
  await page.close();
  await wait(500);
}

async function follow(ctx, name) {
  const page = await ctx.newPage();
  page.on('pageerror', e => out.problems.push(name + ' pageerror: ' + e));
  await page.goto(cfg.base + '/team/');
  await page.evaluate(() => { window.first = true; dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })); });
  await page.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror, null, { timeout: 60000 });
  const there = async (path) => {
    await page.waitForFunction((path) => location.pathname === path && !altioraPassage.goal && !altioraPassage.moving, path, { timeout: 60000 });
    await wait(1800);
    if (!await page.evaluate(() => window.first === true)) out.problems.push(name + ': ' + path + ' was loaded the ordinary way');
  };
  const press = (sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);
  await press('.menu-box a[href$="programmes/"]'); await there('/programmes/');
  await press('main .programme-link[href*="global-health"]'); await there('/programmes/global-health-literacy/');
  await page.evaluate(() => { setTimeout(() => history.back(), 0); }); await there('/programmes/');
  await page.evaluate(() => { setTimeout(() => history.back(), 0); }); await there('/team/');
  await press('footer a[href$="opportunities/"]'); await there('/opportunities/');
  await page.evaluate(() => document.querySelector('#filters input[name=type]').click());
  await wait(3000);
  await storage(page, name);
  await page.close();
  await wait(500);
}

(async () => {
  const modes = {links: { person: true }, person: { person: true }, gpc: { person: true, gpc: true }, automation: {}, 'headless-ua': { person: true, ua: false }};
  const browser = await chromium.launch(modes[cfg.mode].ua === false ? {} : { args: ['--user-agent=' + CHROME] });
  try {
    const ctx = await context(browser, cfg.mode, modes[cfg.mode]);
    await (cfg.mode === 'links' ? follow : visit)(ctx, cfg.mode);
    await ctx.close();
  } catch (e) {
    out.problems.push('error: ' + (e && e.stack || e));
  }
  await browser.close();
  console.log(JSON.stringify(out));
})();
