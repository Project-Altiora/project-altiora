const { cfg, expect, visit, run } = require('./browser_kit.js');

const RULES = /\/search\.[0-9a-f]+\.js$/, WAVE = /\/tide\.[0-9a-f]+\.js$/;
const count = (page) => page.textContent('#count');
const shown = (page) => page.$$eval('#cards .opp', (cs) => cs.filter((c) => !c.hidden).map((c) => c.dataset.id).join());
const sifted = (page) => page.waitForFunction(() => / of /.test(document.getElementById('count')?.textContent), null, { timeout: 8000 });

async function fresh(browser, options, path = '/opportunities/', before) {
  const v = await visit(browser, options), asked = [];
  v.asked = (what) => asked.filter((u) => what.test(u)).length;
  v.page.on('request', (r) => asked.push(new URL(r.url()).pathname));
  if (before) await before(v.page);
  await v.page.goto(cfg.base + path);
  await v.page.waitForFunction(() => window.altioraPassage !== undefined || matchMedia('(prefers-reduced-motion:reduce)').matches, null, { timeout: 8000 });
  return v;
}

run(async (browser) => {
  let whole, found;
  for (const [name, options] of [['mouse', { width: 1440 }], ['finger', { width: 390, options: { height: 664, context: { isMobile: true, hasTouch: true } } }]]) {
    const v = await fresh(browser, { ...options, name }), { page } = v;
    await v.step('the rules of the search and the wave come when they are needed', async () => {
      await page.waitForTimeout(600);
      expect(!v.asked(RULES) && !v.asked(WAVE), 'asked for at once');
      whole = await count(page);
      if (name === 'finger') await page.touchscreen.tap(195, 300); else await page.mouse.move(300, 300);
      await page.waitForTimeout(500);
      expect(!v.asked(RULES) && !v.asked(WAVE), 'the first sign of a hand asks for ' + [v.asked(RULES), v.asked(WAVE)]);
      if (name === 'mouse') {
        await page.mouse.move(500, 860);
        await page.waitForTimeout(400);
        expect(v.asked(WAVE) === 1, 'the pointer over the list does not bring the wave');
      }
      await page.evaluate(() => { document.getElementById('found').scrollIntoView({ behavior: 'instant' }); document.querySelector('[name=type][value=competition]').click(); });
      await sifted(page);
      await page.waitForTimeout(400);
      expect(!v.asked(RULES) && v.asked(WAVE) === 1, 'the list and a filter ask for ' + [v.asked(RULES), v.asked(WAVE)]);
      await page.focus('#q');
      await page.waitForFunction(() => window.AltioraSearch);
      expect(v.asked(RULES) === 1, 'the search field asked ' + v.asked(RULES) + ' times');
    });
    await v.axe('search'); await v.fits('search');
    await v.close();
  }

  for (const [name, options] of [['mouse', { width: 1440 }], ['finger', { width: 390, options: { height: 664, context: { isMobile: true, hasTouch: true } } }], ['calm', { width: 390, options: { context: { reducedMotion: 'reduce' } } }]]) {
    const v = await fresh(browser, { ...options, name }), { page } = v, small = options.width < 961;
    await v.step('one press leads from the search to the list, as often as you like', async () => {
      await page.fill('#q', 'science');
      await page.waitForFunction(() => !document.getElementById('echo').hidden);
      await page.waitForTimeout(700);
      for (const open of small ? [false, true] : [false]) {
        if (open) { await page.click('#filters-toggle'); await page.waitForTimeout(900); }
        for (const way of ['link', 'link', 'Enter', 'Enter']) {
          await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
          await page.focus('#q');
          await page.waitForTimeout(250);
          if (way === 'link') await page.click('#echo'); else await page.keyboard.press('Enter');
          await page.waitForTimeout(1300);
          const at = await page.evaluate(() => { const c = document.getElementById('count').getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect(); return { top: c.top, under: Math.max(0, bar.bottom), high: innerHeight, focus: document.activeElement.id, q: new URL(location.href).searchParams.get('q'), first: [...document.querySelectorAll('#cards .opp')].find((x) => !x.hidden).getBoundingClientRect().top }; });
          expect(at.top >= at.under && at.top < at.under + 90 && at.first < at.high * .6 && at.focus === 'count' && at.q === 'science', way + (open ? ' with the filters open' : '') + ' leads to ' + JSON.stringify(at));
        }
      }
    });
    await v.close();
  }

  const slow = await fresh(browser, { width: 1440, name: 'slow' }, '/opportunities/', (page) => page.route(RULES, async (r) => { await new Promise((ok) => setTimeout(ok, 900)); await r.continue(); }));
  await slow.step('words typed before the rules have arrived', async () => {
    const { page } = slow;
    await page.fill('#q', 'scholarship');
    await page.waitForTimeout(300);
    expect(await count(page) === whole && await page.evaluate(() => !window.AltioraSearch), 'the list changed without its rules: ' + await count(page));
    await sifted(page);
    found = await shown(page);
    expect(found && new URL(page.url()).searchParams.get('q') === 'scholarship', 'the address says ' + page.url());
    await page.fill('#q', '');
    await page.waitForFunction((n) => document.getElementById('count').textContent === n, whole);
  });
  await slow.close();

  const lost = await fresh(browser, { width: 1440, name: 'lost' }, '/opportunities/?q=scholarship', async (page) => { let n = 0; await page.route(RULES, (r) => (n++ < 2 ? r.abort() : r.continue())); });
  await lost.step('a search in the address, and the rules lost twice on the way', async () => {
    const { page } = lost;
    expect(await page.inputValue('#q') === 'scholarship', 'the field forgot the words');
    await sifted(page);
    expect(lost.asked(RULES) === 3 && await shown(page) === found, 'asked ' + lost.asked(RULES) + ' times, shows ' + await shown(page));
  });
  await lost.close();

  const gone = await fresh(browser, { width: 1440, name: 'gone' }, '/opportunities/', (page) => page.route(RULES, async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); }));
  await gone.step('left before the rules arrived, and back', async () => {
    const { page } = gone;
    await page.mouse.move(300, 300);
    await page.fill('#q', 'scholarship');
    await page.click('#cards .opp a');
    await page.waitForFunction(() => !document.getElementById('cards') && window.AltioraSearch, null, { timeout: 12000 });
    await page.waitForFunction(() => !altioraPassage.moving);
    await page.evaluate(() => history.back());
    await sifted(page);
    expect(await shown(page) === found, 'after Back it shows ' + await shown(page));
  });
  await gone.close();

  const now = await fresh(browser, { width: 1440, name: 'now' }, '/opportunities/', (page) => page.route(RULES, async (r) => { await new Promise((ok) => setTimeout(ok, 500)); await r.continue(); }));
  await now.step('somebody in need of help is not left waiting', async () => {
    const { page } = now;
    await page.fill('#q', 'helpline');
    await page.waitForFunction(() => document.querySelector('#now a'), null, { timeout: 3000 });
  });
  await now.close();
});
