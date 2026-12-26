const { cfg, out, expect, visit, run } = require('./browser_kit.js');

run(async (browser) => {
  for (const width of [390, 1440]) {
    const v = await visit(browser, { width }), { page } = v;
    const names = () => page.$$eval('#help-list .service', (cs) => cs.filter((c) => c.offsetParent).map((c) => c.querySelector('h3').textContent.split(' ')[0]).sort().join(' '));
    await v.step('choose services that need no voice call', async () => {
      await page.goto(cfg.base + '/help/');
      const every = await names(), box = page.getByLabel('Show only services I can reach without a voice call');
      expect(every.split(' ').length === 5, 'the page shows ' + every);
      await box.focus(); await page.keyboard.press('Space');
      expect(await box.isChecked() && !(await names()).includes('National') && (await names()).split(' ').length === 4, 'it shows ' + await names());
      expect(await page.textContent('#help-count') === '4 checked services for that choice.', 'the count says ' + await page.textContent('#help-count'));
      await v.shot('help-without-call', '.help-pick'); await v.axe('help-without-call'); await v.fits('help-without-call');
      await page.selectOption('#hc', 'EG');
      expect((await names()).split(' ').length === 1, 'in Egypt it shows ' + await names());
      await page.selectOption('#hn', 'emergency');
      expect(await names() === '' && await page.isVisible('#help-none'), 'nothing says that no service fits');
      expect(page.url() === cfg.base + '/help/' && await page.evaluate(() => localStorage.length + sessionStorage.length + JSON.stringify(history.state).length) === 4, 'the choice is kept somewhere');
      await page.goto(cfg.base + '/about/'); await page.goBack(); await page.waitForTimeout(200);
      expect(!(await box.isChecked()) && await names() === every, 'the choice came back with Back');
      expect(await page.inputValue('#hc') + await page.inputValue('#hn') === '', 'the country or the kind of help came back with Back');
    });
    await v.close();
  }
});
