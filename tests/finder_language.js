const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const shown = (page) => page.$$eval('#cards .opp', (cs) => cs.filter((c) => !c.hidden).map((c) => c.dataset.id).sort().join(' '));
const note = (page) => page.$eval('#language-note', (e) => (e.hidden ? '' : e.textContent));
const states = (page) => page.evaluate(() => JSON.parse(document.getElementById('page-data').textContent).opps.map((o) => [o.id, o.languages, o.type]));

run(async (browser) => {
  for (const width of [390, 1440]) {
    const v = await visit(browser, { width }), { page } = v;
    await v.step('choose', async () => {
      await page.goto(cfg.base + '/opportunities/');
      const all = await states(page), silent = all.filter((x) => !x[1].length);
      const inside = (code, type) => all.filter((x) => x[1].includes(code) && (!type || x[2] === type)).map((x) => x[0]).sort().join(' ');
      expect(silent.length > 1 && inside('en') && inside('ar') && inside('en') !== inside('ar'), 'the records prove nothing');
      expect(await note(page) === '', 'the note shows before a language is chosen');
      if (width < 960) await page.click('#filters-toggle');
      expect(!(await page.$$eval('#language option', (os) => os.map((o) => o.textContent))).some((t) => /^[a-z]{2}(-|$)/.test(t)), 'a code shows as a choice');
      for (const [code, name] of [['en', 'English'], ['ar', 'Arabic'], ['sign language', 'Sign language']]) {
        await page.selectOption('#language', { label: name });
        expect(await shown(page) === inside(code), name + ' shows ' + await shown(page));
        expect(await note(page) === silent.length + ' more listings fit but do not say which language they run in.', name + ' says ' + await note(page));
        expect((await page.$$eval('#cards .opp:not([hidden]) [data-why]', (w) => w.map((x) => x.textContent))).every((t) => t.includes('run in ' + name)), 'a card does not say it runs in ' + name);
        expect(await page.evaluate(() => new URLSearchParams(location.search).get('language')) === code, 'not in the address');
      }
      await page.selectOption('#language', 'ar');
      await v.axe('finder-language'); await v.fits('finder-language'); await v.shot('finder-language', '#filters');
      if (width < 960) { await page.click('#filters-toggle'); await v.shot('finder-language-note', '#count'); await page.click('#filters-toggle'); }
      await page.check('[name=type][value=scholarship]');
      const left = silent.filter((x) => x[2] === 'scholarship').length;
      expect(await shown(page) === '' && await note(page) === left + ' more listing' + (left === 1 ? ' fits but does' : 's fit but do') + ' not say which language ' + (left === 1 ? 'it runs' : 'they run') + ' in.', 'with another filter: ' + await note(page));
      await v.axe('finder-language-empty'); await v.shot('finder-language-empty', '#count');
      await page.click('#empty button:has-text("Remove the language")');
      expect(await shown(page) === all.filter((x) => x[2] === 'scholarship').map((x) => x[0]).sort().join(' ') && await note(page) === '', 'removing the language');
    });
    await v.step('links', async () => {
      await page.goto(cfg.base + '/opportunities/?language=ar');
      await page.waitForFunction(() => document.getElementById('count').textContent.includes(' of '));
      expect(await page.inputValue('#language') === 'ar', 'the link was not read');
      await page.goto(cfg.base + '/opportunities/?language=xx');
      await page.waitForFunction(() => !location.search);
      expect(await page.inputValue('#language') === '' && await page.isHidden('#empty'), 'a language the page does not know empties the list');
    });
    await v.close();
  }
});
