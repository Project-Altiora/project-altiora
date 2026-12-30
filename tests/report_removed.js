const { cfg, expect, visit, run } = require('./browser_kit.js');

run(async (browser) => {
  for (const width of [390, 1440]) {
    const team = await visit(browser, { width });
    await team.step('team page', async () => {
      await team.page.goto(cfg.base + '/team/');
      expect(await team.page.getByRole('button', { name: /report/i }).count() === 0, 'a Report button is on the team page');
      await team.page.locator('#jerry .profile-link').press('Enter');
      await team.page.locator('dialog.profile [data-show-email="jerry"]').press('Enter');
      await team.page.locator('dialog.profile .member-actions a[href="mailto:synthetic@example.org"]').waitFor({ timeout: 8000 });
      expect(await team.page.getByRole('button', { name: /report/i }).count() === 0, 'a Report button is in the profile');
      await team.shot('team-without-report', 'dialog.profile .member-actions');
      await team.axe('team-without-report');
      await team.fits('team-without-report');
    });
    await team.close();
    const k = await visit(browser, { width, session: cfg.editor });
    await k.step('editors queue', async () => {
      await k.page.goto(cfg.base + '/account/editor/');
      await k.page.waitForSelector('#queue:not([hidden])', { timeout: 15000 });
      const open = await k.page.locator('#reports .listing-row').count();
      expect(open === (width === 390 ? 2 : 0), open + ' open reports are shown at ' + width);
      expect(await k.page.locator('#reports-part').isVisible() === (open > 0), 'the Reports section shows with nothing in it, or hides an open report');
      if (open) { await k.shot('queue-open-report', '#reports-part'); await k.axe('queue-open-report'); }
      for (let left = open; left > 0; left--) {
        await k.page.getByRole('button', { name: 'Close the report' }).first().click();
        await k.page.waitForFunction((n) => document.querySelectorAll('#reports .listing-row').length === n, left - 1, { timeout: 8000 });
      }
      expect(!(await k.page.locator('#reports-part').isVisible()), 'the Reports section stays after the last report is closed');
      await k.shot('queue-no-report');
      await k.axe('queue-no-report');
      await k.fits('queue-no-report');
    });
    await k.close();
  }
});
