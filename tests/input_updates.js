const { cfg, expect, visit, run } = require('./browser_kit.js');

run(async (browser) => {
  for (const width of [390, 1440]) {
    const v = await visit(browser, { width, session: cfg.admin }), { page } = v, id = 'correct-me-' + width;
    const ready = await v.step('an admin sees each change before a listing is corrected', async () => {
      await page.goto(cfg.base + '/account/admin/#input');
      await page.waitForSelector('#input:not([hidden])', { timeout: 15000 });
      await page.setInputFiles('#i-file', { name: 'corrected.csv', mimeType: 'text/csv', buffer: Buffer.from(cfg.files[width], 'base64') });
      await page.click('#input-form button[type=submit]');
      const row = page.locator('#input-preview .listing-row').filter({ hasText: id });
      await row.waitFor({ timeout: 15000 });
      const t = await row.textContent();
      expect(t.includes('Corrects a listing') && t.includes('On paper') === false, 'the row does not say it corrects a listing: ' + t);
      expect(await row.locator('.changes tbody tr').count() === 2, 'not every change is listed');
      expect((await row.locator('.changes').textContent()).includes('Correct me ' + width) && (await row.locator('.changes').textContent()).includes('A corrected title ' + width), 'old and new are not both shown');
      expect(t.includes('it comes off the site until a member verifies it'), 'no warning that the listing comes off the site');
      expect(!(await row.getByRole('checkbox').isChecked()), 'the correction is ticked before anyone read it');
      await v.shot('input-corrects', '#input-preview'); await v.axe('input-corrects'); await v.fits('input-corrects');
    });
    if (ready) await v.step('ticked, it is corrected and waits', async () => {
      await page.locator('#input-preview .listing-row').filter({ hasText: id }).getByRole('checkbox').check();
      await page.getByRole('button', { name: /^Import/ }).click();
      await page.locator('#input-preview .notice.ok').filter({ hasText: '1 listing corrected.' }).waitFor({ timeout: 20000 });
      await page.locator('#all-listings [data-listing="' + id + '"][data-state="waiting"]').waitFor({ timeout: 15000 });
    });
    await v.close();
  }
});
