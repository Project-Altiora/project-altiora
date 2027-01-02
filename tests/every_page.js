const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const { look, all, sizes, borders, names, reach, ring, tall, walk, SPACED } = require('./page_checks.js');

const say = (what, list) => { for (const x of list) out.problems.push(what + ' ' + x); };
const quiet = (list) => list.filter((x) => !/^(is spaced|has no language)/.test(x));
const home = (at) => /^\/([a-z]{2}\/)?$/.test(at);
const FILM = () => { WebGL2RenderingContext.prototype.drawArrays = () => {}; };

async function check(v, what, name) {
  const { page } = v;
  await v.axe(name); await v.fits(name);
  say(what, (await page.evaluate(sizes)).found); say(what, await names(page)); say(what, await borders(page));
  if (v.width < 600) say(what, await page.evaluate(tall));
}

async function stops(page, what) {
  const w = await walk(page); out.data.stops += w.stops; say(what, w.found);
}

const USED = {
  '/start/': async (v, what) => {
    await v.page.fill('#ask-q', cfg.title); await v.page.waitForSelector('#ask-results .result'); await v.page.waitForTimeout(150);
    await check(v, what, 'results'); await stops(v.page, what); await v.shot('results');
  },
  '/team/': async (v, what) => {
    await v.page.locator('.member .profile-link').first().press('Enter'); await v.page.waitForSelector('dialog[open]'); await v.page.waitForTimeout(400);
    await check(v, what, 'panel'); await stops(v.page, what); await v.page.keyboard.press('Escape');
  },
  '/climb/': async (v, what) => {     // it first asks which mountain to show; the page itself is behind that question
    const { page } = v; await page.locator('#lookBox button[value=low]').press('Enter'); await page.waitForSelector('#lookBox', { state: 'hidden' });
    await page.waitForFunction(() => !document.body.classList.contains('loading'), null, { timeout: 60000 }); await page.waitForTimeout(600);
    await check(v, what, 'map'); say(what, await page.evaluate(reach)); say(what, await page.evaluate(look)); await stops(page, what);
  },
  '/essentials/': async (v, what) => {     // it asks the same about its market, and keeps its pages behind the question
    const { page } = v; await page.locator('#look button[value=low]').press('Enter'); await page.waitForSelector('#look', { state: 'hidden' });
    await page.waitForSelector('body.live', { timeout: 60000 }); await page.waitForTimeout(1200);
    await check(v, what, 'market'); say(what, await page.evaluate(reach)); say(what, await page.evaluate(look)); await stops(page, what);
  },
  '/opportunities/': async (v, what) => {
    const { page } = v, open = page.locator('.filters-toggle');
    if (await open.isVisible()) { await open.click(); await check(v, what + ' with the filters open', 'filters'); await stops(page, what + ' with the filters open'); await open.click(); }
    for (const which of ['first', 'last']) { const b = page.locator('.opp [data-compare]')[which](); await b.scrollIntoViewIfNeeded(); await b.click(); }
    await page.waitForSelector('#tray:not([hidden])');
    say(what + ' with the tray showing', await page.evaluate(reach)); await stops(page, what + ' with the tray showing'); await v.shot('tray', '.opp:nth-of-type(3)');
    await page.click('#show-compare'); await page.waitForSelector('#compare-table td'); await check(v, what + ' comparing', 'compare'); await stops(page, what + ' comparing'); await page.keyboard.press('Escape');
  },
};

async function menu(v, what) {
  const { page } = v, top = page.locator('.menu > summary');
  if (!(await top.isVisible())) return;
  await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement.blur(); }); await top.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await check(v, what + ' with the menu open', 'menu'); await v.shot('menu');
  await top.focus(); for (let i = await page.locator('.menu-box :is(a, summary):visible').count(); i >= 0; i--) await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  const past = await page.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(), over = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { out: !e.closest('header'), clear: !!over && (e.contains(over) || over.contains(e)), what: e.outerHTML.slice(0, 90) }; });
  expect(past.out, 'the last Tab should leave the menu, not reach ' + past.what);
  expect(past.clear, 'the open menu covers what comes after it: ' + past.what);
}

async function languages(v, what) {
  const { page } = v; if (!await page.locator('.langs').count()) return;
  const wide = await page.locator('.langs-bar > summary').isVisible();
  if (!wide) { await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement.blur(); }); await page.locator('.menu > summary').first().click(); }
  const open = page.locator(wide ? '.langs-bar > summary' : '.langs-box > summary'), list = page.locator(wide ? '.langs-bar a' : '.langs-box a');
  await open.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  expect(await list.count() === 11 && await list.first().isVisible() && await list.last().isVisible(), 'the list of languages does not open');
  say(what + ' with the languages open', (await page.evaluate(sizes)).found); say(what + ' with the languages open', await page.evaluate(look));
  await page.goto(page.url()); await page.waitForLoadState('networkidle');
}

const everyPage = (browser) => all(cfg.widths.flatMap((width) => cfg.pages.flatMap((at) => (home(at) ? [false, true] : [false]).map((film) => ({ at, width, film })))), async ({ at, width, film }) => {
  const v = await visit(browser, { width, name: cfg.name + '-', allowed: [[404, '/'], [503, '/api/']], options: { height: width === 320 ? 720 : 900, context: { reducedMotion: film ? 'no-preference' : 'reduce' } } });
  const { page } = v, what = cfg.name + ' ' + at + (film ? ' film ' : ' ') + width;
  await v.step(at, async () => {
    if (film) await page.addInitScript(FILM);
    await page.goto(cfg.base + at);
    if (film) {
      await page.evaluate(() => dispatchEvent(new Event('pointermove')));
      const shows = await (await page.waitForFunction(() => {
        const root = document.documentElement;
        return root.classList.contains('film') ? document.querySelector('.picture').classList.contains('shown') && !root.dataset.scene && 'the film' : 'the stills';
      }, null, { timeout: 45000 })).jsonValue();
      expect(width === 320 || shows === 'the film', 'the home page shows ' + shows + ' where the film has room');
    }
    await page.waitForLoadState('networkidle');
    if (film) await stops(page, what);
    else {
      await check(v, what, at); say(what, await page.evaluate(reach)); await stops(page, what); if (cfg.languages) { say(what, await page.evaluate(look)); await languages(v, what); }
      if (USED[at] && cfg.use) await USED[at](v, what + ' in use');
      if (cfg.menu.includes(at)) { await page.goto(cfg.base + at); await page.waitForLoadState('networkidle'); await menu(v, what); await page.goto(cfg.base + at); await page.waitForLoadState('networkidle'); }
    }
    await page.addStyleTag({ content: SPACED }); await page.waitForTimeout(film ? 500 : 100);
    say(what + ' with spaced text', quiet(await page.evaluate(look))); if (cfg.shoot.includes(at) && !film) await v.shot('spaced');
  });
  await v.close();
});

const startHere = (browser) => all([...cfg.widths], async (width) => {
  const v = await visit(browser, { width, name: 'start-' }), { page } = v;
  await v.step('Start here says how many results there are and nothing else', async () => {
    await page.goto(cfg.base + '/start/'); await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      window.told = [];
      for (const e of document.querySelectorAll('[aria-live]:not([aria-live=off]), [role=status], [role=alert], [role=log], output')) new MutationObserver(() => told.push([e.id || e.className, e.textContent])).observe(e, { childList: true, characterData: true, subtree: true });
    });
    const type = async (text) => { await page.evaluate(() => { told.length = 0; }); await page.fill('#ask-q', ''); await page.locator('#ask-q').pressSequentially(text, { delay: 25 }); await page.waitForTimeout(900); return page.evaluate(() => ({ told, shown: document.querySelectorAll('#ask-results .result').length })); };
    for (const [text, says] of cfg.said) {
      const { told, shown } = await type(text), last = told[told.length - 1];
      expect(told.every(([id]) => id === 'ask-count'), text + ' is read out by more than the count: ' + JSON.stringify(told).slice(0, 400));
      expect(last && last[1] === says.replace('#', shown || 'No'), `"${text}" should be answered with "${says.replace('#', shown || 'No')}", not ${JSON.stringify(last)}`);
    }
  });
  await v.step('Enter opens a page of this site and never leaves it', async () => {
    await page.goto(cfg.base + '/start/'); await page.waitForLoadState('networkidle');
    await page.fill('#ask-q', cfg.app); await page.waitForSelector('#ask-results .result'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    const at = await page.evaluate(() => ({ here: location.pathname, on: document.activeElement.href || document.activeElement.id }));
    expect(at.here === '/start/' && at.on === cfg.outside, 'an outside first result should only get the focus: ' + JSON.stringify(at));
    await page.fill('#ask-q', cfg.title); await page.waitForTimeout(250); const first = await page.locator('#ask-results .result').first().getAttribute('href');
    await page.locator('#ask-q').press('Enter'); await page.waitForURL(new URL(first, cfg.base + '/start/').href);
  });
  await v.close();
});

const picture = (browser) => all([...cfg.widths], async (width) => {
  const v = await visit(browser, { width, name: 'picture-', allowed: [[503, '/api/']] }), { page } = v;
  for (const at of ['/account/', '/forms/member-profile/']) await v.step('"Choose a picture" on ' + at, async () => {
    await page.goto(cfg.base + at); await page.waitForLoadState('networkidle');
    await page.evaluate(() => { for (let e = document.querySelector('input[type=file]'); e; e = e.parentElement) { e.hidden = false; if (e.matches('details')) e.open = true; } });
    await page.locator('input[type=file]').first().focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement.type === 'file'), 'the keyboard does not reach it');
    expect(await ring(page), 'nothing shows that it has the focus'); await v.shot('choose' + at.replace(/\W+/g, '-').replace(/-$/, ''));
  });
  await v.close();
});

run(async (browser) => { out.data.stops = 0; await everyPage(browser); if (cfg.said) { await startHere(browser); await picture(browser); } });
