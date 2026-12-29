const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const SAID = new RegExp(cfg.said, 'i');

async function quiet(page, where) {
  const seen = await page.evaluate(() => [document.body.innerText.replace((document.getElementById('log') || {}).innerText || ' ', ' '), ...[...document.querySelectorAll('input, select, option, [aria-label], [title], [placeholder]')]
    .map((e) => [e.value, e.textContent, e.getAttribute('aria-label'), e.title, e.placeholder, e.autocomplete].join(' '))].join('\n'));
  const at = SAID.exec(seen);
  expect(!at, where + ' says: ' + (at && seen.slice(Math.max(0, at.index - 60), at.index + 60)));
}

async function signIn(kit, user) {
  const { page } = kit;
  await page.goto(cfg.base + '/account/');
  await page.waitForSelector('#signin:not([hidden])');
  await quiet(page, 'the sign-in form');
  await page.fill('#a-username', user);
  await page.fill('#a-password', cfg.password);
  await page.keyboard.press('Enter');
  await page.waitForSelector('#me:not([hidden])');
  await quiet(page, 'Your account of ' + user);
}

run(async (browser) => {
  const allowed = [[401, '/api/account/me']];
  for (const [who, name] of [['member', cfg.member], ['editor', cfg.editor], ['admin', cfg.admin]]) {
    const kit = await visit(browser, { width: cfg.width, allowed, name: who + '-' }), { page } = kit;
    await kit.step('a password alone signs ' + who + ' in', async () => {
      await signIn(kit, name);
      await kit.shot('two-step-off-account');
      await kit.axe('two-step-off-account');
      await kit.fits('two-step-off-account');
    });
    await kit.step('changing the password and saving the profile still work', async () => {
      await page.fill('#a-current', cfg.password); await page.fill('#a-new', cfg.password);
      await page.click('#password button[type=submit]');
      await page.waitForSelector('#password-done:not([hidden])');
    });
    if (who !== 'member') {
      await kit.step('the editors’ queue opens', async () => {
        await page.goto(cfg.base + '/account/editor/');
        await page.waitForFunction(() => { const s = document.getElementById('state'); return s && (s.hidden || !/Loading/.test(s.textContent)); });
        await quiet(page, 'the Editors’ queue');
        expect(!/first/i.test(await page.locator('#state').innerText().catch(() => '')), 'the queue is closed to them');
      });
      await kit.step('the admin area opens', async () => {
        await page.goto(cfg.base + '/account/admin/');
        await page.waitForSelector('#area:not([hidden])');
        await page.waitForSelector('#roster tbody tr');
        await page.waitForSelector('#settings-box:not([hidden])');
        await quiet(page, 'the admin area');
        const heads = await page.locator('#roster thead th').count(), cells = await page.locator('#roster tbody tr').first().evaluate((r) => r.children.length);
        expect(heads === cells, heads + ' headings over ' + cells + ' cells');
        await kit.shot('two-step-off-roster', '#roster');
        await kit.axe('two-step-off-admin');
      });
    }
    if (who === 'admin') {
      await kit.step('an account and its changes', async () => {
        for (const [has, id] of [['member', cfg.member], ['editor', cfg.editor], ['admin', cfg.admin]]) {
          await page.click('#roster [data-account="' + id + '"]');
          await page.waitForSelector('#account-desk:not([hidden]) dl');
          await quiet(page, 'the account of ' + id);
          for (const role of ['member', 'editor', 'admin']) {
            const pick = page.locator('#account-role');
            if (role === has || !(await pick.count())) continue;
            await pick.selectOption(role);
            await page.click('#account-desk button:has-text("Change role")');
            await page.waitForSelector('#account-desk button:has-text("Go back")');
            await quiet(page, 'making ' + id + ' ' + role);
            await page.click('#account-desk button:has-text("Go back")');
          }
        }
        await kit.shot('two-step-off-one-account', '#account-desk');
      });
    }
    await kit.close();
  }
}, {});
