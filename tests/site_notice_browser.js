const { cfg, expect, visit, run } = require('./browser_kit.js');

run(async (browser) => {
  for (const width of [390, 1440]) {
    const k = await visit(browser, { width, session: cfg.session });
    await k.page.goto(cfg.base + '/account/admin/');
    await k.page.waitForSelector('#area:not([hidden])');
    const box = k.page.locator('#' + cfg.box);
    await k.step('the notice says what is wrong and why', async () => {
      await box.waitFor({ state: 'visible', timeout: 10000 });
      const text = await box.innerText();
      expect(text.includes(cfg.words), text);
      expect(text.includes(cfg.reason), text);
    });
    await k.axe(cfg.box);
    await k.fits(cfg.box);
    await k.shot(cfg.box, '#' + cfg.box);
    await k.close();
  }
});
