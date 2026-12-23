const { cfg, expect, visit, run } = require('./browser_kit.js');

run(async (browser) => {
  for (const width of [390, 1440]) {
    const k = await visit(browser, { width, session: cfg.session });
    await k.page.goto(cfg.base + '/account/admin/');
    await k.page.waitForSelector('#area:not([hidden])');
    const box = k.page.locator('#site-stopped');
    await k.step('the notice says the site stopped updating and why', async () => {
      await box.waitFor({ state: 'visible', timeout: 10000 });
      const text = await box.innerText();
      expect(text.includes('The site has stopped updating'), text);
      expect(text.includes(cfg.reason), text);
    });
    await k.axe('site-stopped');
    await k.fits('site-stopped');
    await k.shot('site-stopped', '#site-stopped');
    await k.close();
  }
});
