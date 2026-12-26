const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const shown = (page) => page.$$eval('#cards .opp', (cs) => cs.filter((c) => !c.hidden).map((c) => c.dataset.id).sort());

async function ask(page, q) {
  await page.fill('#q', ''); await page.waitForFunction(() => !document.getElementById('count').textContent.includes(' of '));
  await page.fill('#q', q); await page.waitForFunction((x) => new URLSearchParams(location.search).get('q') === x, q);
  return shown(page);
}

async function start(page, q) {
  await page.fill('#ask-q', ''); await page.waitForFunction(() => !document.getElementById('ask-results').children.length && !document.getElementById('ask-now').children.length);
  await page.fill('#ask-q', q); await page.waitForFunction(() => document.getElementById('ask-results').children.length || document.getElementById('ask-now').children.length);
  return page.$$eval('#ask-results a.result', (as) => as.map((a) => a.getAttribute('href')));
}

run(async (browser) => {
  out.data.finder = {}; out.data.start = {};
  for (const width of [390, 1440]) {
    const v = await visit(browser, { width }), { page } = v;
    await v.step('the finder', async () => {
      await page.goto(cfg.base + '/opportunities/');
      await page.waitForFunction(() => document.getElementById('count').textContent);
      for (const row of cfg.same) for (const q of row) {
        const ids = await ask(page, q), before = out.data.finder[q];
        expect(!before || JSON.stringify(before) === JSON.stringify(ids), q + ' finds other listings at ' + width);
        out.data.finder[q] = ids;
      }
      await ask(page, 'منح ممولة بالكامل في تركيا');
      expect((await page.textContent('#suggest')).includes('Do you live in Türkiye?'), 'no offer to use the country');
      await v.axe('finder-arabic'); await v.fits('finder-arabic'); await v.shot('finder-arabic', '#q');
      await page.click('#suggest button');
      expect(await page.inputValue('#q') === 'منح ممولة بالكامل في' && await page.inputValue('#live') === 'TR', 'the country was not moved to its own box: ' + await page.inputValue('#q'));
      await page.goto(cfg.base + '/opportunities/');
      await page.waitForFunction(() => document.getElementById('count').textContent);
      await ask(page, 'منح طب');
      expect((await page.textContent('#empty')).includes('Listings are written in English for now'), 'a word it cannot read gets no advice');
      await ask(page, 'منح مجانية');
      const none = await shown(page);
      if (!none.length) expect(!(await page.textContent('#empty')).includes('Listings are written in English'), 'told to search in English although every word was read');
    });
    await v.step('Volunteer', async () => {
      await page.goto(cfg.base + '/volunteer/');
      await page.waitForFunction(() => document.getElementById('count').textContent);
      const all = await shown(page);
      expect(all.length && JSON.stringify(await ask(page, 'فرص تطوع')) === JSON.stringify(all) && JSON.stringify(await ask(page, 'bénévolat')) === JSON.stringify(all), 'Volunteer does not read the words');
    });
    await v.step('Start here', async () => {
      await page.goto(cfg.base + '/start/');
      for (const row of cfg.same) for (const q of row) out.data.start[q] = await start(page, q);
      await start(page, "bourses d'études au Maroc"); await v.axe('start-french'); await v.fits('start-french'); await v.shot('start-french', '#ask');
      await start(page, 'المنح الدراسية'); await v.axe('start-arabic'); await v.shot('start-arabic', '#ask');
    });
    await v.close();
  }
});
