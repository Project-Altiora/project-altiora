const { cfg, out, expect, visit, run } = require('./browser_kit.js');

run(async (browser) => {
  for (const width of [390, 1440]) {
    const k = await visit(browser, { width });
    const ask = async (q) => { await k.page.fill('#ask-q', q); await k.page.waitForTimeout(220); };
    const text = (s) => k.page.evaluate((x) => document.querySelector(x).innerText.replace(/\s+/g, ' ').trim(), s);
    const links = () => k.page.evaluate(() => [...document.querySelectorAll('#ask-now a, #ask-suggest a, #ask-results a')].map((a) => new URL(a.href).pathname + new URL(a.href).hash));
    const safe = async (q) => {
      const all = await links();
      expect(all.includes('/help/'), q + ': no link to help: ' + all);
      expect(!all.some((x) => x.startsWith('/opportunities') || x.startsWith('/volunteer')), q + ' leads to opportunities: ' + all);
    };
    await k.step('nothing published', async () => {
      await k.page.goto(cfg.bare + '/start/');
      for (const q of ['suicide', 'انتحار', 'self harm course', 'volunteer hotline', 'science suicide', 'free depressed']) {
        await ask(q);
        await safe(q);
        expect((await text('#ask-now')).startsWith('Need help now? Contact your local emergency services or an adult you trust.'), q + ': ' + await text('#ask-now'));
        expect(!/\d/.test(await text('#ask-now')), 'a number is shown without a published record');
        expect(!/No page|Nothing/.test(await text('#ask-results')), q + ' is told nothing');
      }
      await k.shot('need-help-now', '#ask');
      await k.axe('need-help-now');
      await k.fits('need-help-now');
      await ask('zzzz qqqq');
      await safe('zero results');
      expect(/Try other words/.test(await text('#ask-results')), 'a search with no result says so');
      expect((await text('#ask-now')).startsWith('Need help now?'), 'words nobody knows lose the way to help');
      const below = () => k.page.evaluate(() => !!(document.querySelector('#ask-results').compareDocumentPosition(document.querySelector('#ask-now')) & Node.DOCUMENT_POSITION_FOLLOWING));
      expect(await below(), 'the way to help stands before the answer to an ordinary search');
      await k.shot('need-help-now-no-result', '#ask');
      for (const q of ['scholarship', 'internships', 'fully funded', 'competition']) {
        await ask(q);
        expect((await text('#ask-now')) === '', q + ' is answered with emergency services');
        expect(/Try other words/.test(await text('#ask-results')), q + ' is not told that nothing matches');
      }
      await ask('suicide');
      expect(!(await below()), 'after an ordinary search the way to help no longer comes first');
      await ask('computer science');
      expect((await text('#ask-now')) === '', 'an ordinary search shows the crisis line');
      expect((await links()).some((x) => x.startsWith('/opportunities/harvard-cs50x')), 'the listing is gone');
      await ask('');
      expect((await text('#ask-now')) === '', 'an empty box shows the crisis line');
    });
    await k.step('Enter goes to the help link', async () => {
      await ask('i want to die');
      await k.page.press('#ask-q', 'Enter');
      expect(await k.page.evaluate(() => document.activeElement.textContent) === 'Find local help', 'the help link is not focused');
      expect(new URL(k.page.url()).pathname === '/start/', 'the page changed');
    });
    await k.step('services come only from published records', async () => {
      await k.page.goto(cfg.full + '/start/');
      await ask('suicide');
      expect(!/999|16000/.test(await text('#ask-now')), 'a service is named for no known place');
      await ask('suicide qatar');
      await safe('suicide qatar');
      const said = await text('#ask-now');
      expect(/999/.test(said) && /16000/.test(said), 'the services of Qatar are missing: ' + said);
      await k.shot('need-help-now-qatar', '#ask');
      await k.axe('need-help-now-qatar');
      await ask('suicide egypt');
      expect(!/999|16000/.test(await text('#ask-now')), 'another country gets Qatar’s numbers');
    });
    await k.step('the finder', async () => {
      await k.page.goto(cfg.bare + '/opportunities/');
      await k.page.fill('#q', 'suicide'); await k.page.waitForTimeout(400);
      expect(/^Need help now\?/.test(await text('#now')), 'the finder says nothing');
      await k.shot('need-help-now-finder', '#now');
      await k.axe('need-help-now-finder');
      await k.page.fill('#q', 'science'); await k.page.waitForTimeout(400);
      expect((await text('#now')) === '', 'an ordinary search shows the line');
    });
    await k.step('find local help', async () => {
      await k.page.goto(cfg.bare + '/help/');
      await k.shot('help-nothing-published');
      await k.axe('help-nothing-published');
      await k.page.goto(cfg.full + '/help/');
      await k.page.selectOption('#hc', 'other');
      expect(await text('#help-none') === 'We have only checked services in a few countries so far. See the official directories', await text('#help-none'));
      await k.axe('help-published');
    });
    await k.close();
  }
});
