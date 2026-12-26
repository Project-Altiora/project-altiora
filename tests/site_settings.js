const { cfg, expect, visit, run } = require('./browser_kit.js');

run(async (browser) => {
  const v = await visit(browser, { width: cfg.width, session: cfg.session, allowed: [[502, '/api/manage/settings']] }), { page } = v;
  await v.step('a failed load says so and can be tried again', async () => {
    await page.route('**/api/manage/settings', (r) => r.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' }));
    await page.goto(cfg.base + '/account/admin/');
    await page.locator('#settings-err').filter({ hasText: 'could not read' }).waitFor();
    await page.unroute('**/api/manage/settings');
    await page.locator('#settings-again button').click();
    await page.waitForSelector('#modules-on li');
  });
  await v.step('it names what is on, what is off and who decides', async () => {
    const text = await page.locator('#settings').innerText();
    for (const words of ['Sidelined by the project lead on 17 December 2026.', 'Ad Altiora, Towards higher', 'File: content/home.json, under letter.', 'Decided by the project lead.', 'Decided by the health programme.', 'Address: /team/.'])
      expect(text.includes(words), 'missing: ' + words);
    expect(await page.locator('#settings').locator('input, textarea, select').count() === 0, 'something on this page can be edited');
    await v.shot('site-settings', '#settings'); await v.axe('site-settings'); await v.fits('site-settings');
    await v.shot('site-settings-words', '#wording');
  });
  await v.close();
});
