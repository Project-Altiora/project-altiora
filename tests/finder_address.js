const { chromium } = require('playwright');
const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const shown = (page) => page.$$eval('#cards .opp', (cs) => cs.filter((c) => !c.hidden).map((c) => c.dataset.id).sort().join(' '));
const ready = (page) => page.waitForFunction(() => document.getElementById('own-link') && window.written && window.written.length);
const told = /live|age=|EG|16/;

async function watch(ctx) {
  await ctx.addInitScript(() => {
    window.written = [];
    for (const k of ['pushState', 'replaceState']) {
      const real = history[k].bind(history);
      history[k] = (state, title, url) => { window.written.push(JSON.stringify(state) + ' ' + url); return real(state, title, url); };
    }
  });
}

async function clean(page, what) {
  const said = await page.evaluate(() => [location.href, JSON.stringify(history.state)].concat(window.written));
  expect(!said.some((x) => told.test(x.replace(/127\.0\.0\.1:\d+/, ''))), what + ': the address or history says ' + said.filter((x) => told.test(x.replace(/127\.0\.0\.1:\d+/, ''))).join(' | '));
}

async function holds(page, what, want) {
  expect(await page.inputValue('#live') === 'EG' && await page.inputValue('#age') === '16', what + ': the boxes say ' + await page.inputValue('#live') + ' ' + await page.inputValue('#age'));
  for (let i = 0; i < 20 && await shown(page) !== want; i++) await page.waitForTimeout(100);
  expect(await shown(page) === want, what + ': other listings: ' + await shown(page));
}

async function through(browser, width, route, query, kept = false) {
  const v = await visit(browser, { width, name: route }), { page, ctx } = v, at = cfg.base + '/' + route + '/';
  await watch(ctx);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  let want = '', link = '';
  await v.step('typed', async () => {
    await page.goto(at + query); await ready(page);
    const entries = await page.evaluate(() => history.length), all = await shown(page);
    if (width < 960) await page.click('#filters-toggle');
    expect(!(await page.isVisible('#own-link')), 'the link choice shows before there is anything to put in it');
    await page.selectOption('#live', 'EG');
    expect(await page.textContent('#own-copy') === 'Copy a link with your country', await page.textContent('#own-copy'));
    await page.fill('#age', '16');
    await page.waitForFunction(() => document.getElementById('own-copy').textContent === 'Copy a link with your age and country');
    want = await shown(page);
    expect(want !== all, 'age and country change nothing, so this proves nothing');
    await clean(page, 'typed');
    expect(await page.evaluate(() => location.search) === query, 'the other filters left the address');
    expect(await page.evaluate(() => history.length) === entries, 'a step was added to the history');
  });
  await v.step('a link by choice', async () => {
    await page.click('#own-copy');
    await page.waitForFunction(() => document.getElementById('own-said').textContent === 'Copied');
    await v.axe('finder-link'); await v.fits('finder-link'); await v.shot('finder-link', '#own-link');
    link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link === at + query + '#live=EG&age=16', 'copied ' + link);
    await clean(page, 'copied');
  });
  await v.step('the copied link and old links', async () => {
    const old = at + (query ? query + '&' : '?') + 'live=EG&age=16';
    for (const url of [link, old]) {
      const other = await ctx.newPage(), asked = [];
      other.on('request', (r) => asked.push(r.url()));
      await other.goto(url); await ready(other);
      await holds(other, url, want); await clean(other, url);
      if (url === link) expect(!asked.some((u) => /age=/.test(u)), 'the age went to the server: ' + asked[0]);
      await other.close();
    }
  });
  await v.step('away and back', async () => {
    const here = page.url();
    await page.evaluate(() => { document.wasHere = true; });
    if (want) { await page.click('#cards .opp:not([hidden]) h3 a'); await page.waitForURL(/\/opportunities\/[a-z0-9-]+\/$/); } else await page.goto(cfg.base + '/start/');
    await page.evaluate(() => { setTimeout(() => history.back()); }); await page.waitForURL(here, { waitUntil: 'commit' }); await ready(page);
    expect(await page.evaluate(() => !!document.wasHere) === kept, kept ? 'the page did not come out of the page cache' : 'the page came out of the page cache');
    await holds(page, 'back', want); await clean(page, 'back');
  });
  await v.step('clear', async () => {
    if (width < 960 && !(await page.isVisible('#reset'))) await page.click('#filters-toggle');
    await page.click('#reset');
    expect(await page.inputValue('#live') === '' && await page.inputValue('#age') === '' && !(await page.isVisible('#own-link')), 'not cleared');
  });
  await v.step('a browser that refuses to copy', async () => {
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('no')); });
    await page.fill('#age', '16'); await page.waitForSelector('#own-copy:visible'); await page.click('#own-copy');
    await page.waitForFunction(() => !document.getElementById('own-text').hidden);
    expect(await page.inputValue('#own-text') === await page.evaluate(() => location.origin + location.pathname + location.search + '#age=16'), await page.inputValue('#own-text'));
    expect(await page.evaluate(() => { const b = document.getElementById('own-text'); return document.activeElement === b && b.selectionEnd === b.value.length && b.selectionStart === 0; }), 'the link is not selected');
    await v.axe('finder-link-by-hand'); await v.fits('finder-link-by-hand');
  });
  await v.close();
}

run(async (browser) => {
  for (const width of [390, 1440]) {
    await through(browser, width, 'opportunities', '?sort=az');
    await through(browser, width, 'volunteer', '?type=volunteering');
  }
  const keeps = await chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  await through(keeps, 1440, 'opportunities', '?sort=az', true);
  await keeps.close();
});
