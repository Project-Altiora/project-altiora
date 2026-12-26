const { cfg, expect, visit, run } = require('./browser_kit.js');
const press = (scope, name) => scope.getByRole('button', { name, exact: true }).click();
const says = (page, sel, words) => page.locator(sel).filter({ hasText: words }).first().waitFor({ timeout: 20000 });

run(async (browser) => {
  const v = await visit(browser, { width: cfg.width, session: cfg.admin, allowed: [[422, '/api/manage/'], [409, '/api/manage/'], [403, '/api/account/setup']] }), { page } = v;
  await page.goto(cfg.base + '/account/admin/');
  await page.waitForSelector('#roster tbody tr');
  const row = (name) => page.locator('#roster tbody tr').filter({ hasText: name });
  const values = () => page.$$eval('#new-link input', (all) => all.map((i) => i.value));
  const opened = async (link) => page.evaluate(async (t) => (await fetch('/api/account/setup', { headers: { Authorization: 'Bearer ' + t } })).status, link.split('#t=')[1]);

  await v.step('a username is suggested, can be changed, and a bad one is explained', async () => {
    await page.fill('#m-name', 'محمد تجريبي');
    await page.waitForFunction(() => document.getElementById('m-username').value === 'mhmd-tjryby');
    expect((await page.textContent('#m-username-hint')).includes('the way they spell their name in English'), 'no hint for an Arabic name');
    await page.fill('#m-username', 'main'); await press(page.locator('#add-member'), 'Add member');
    await says(page, '#m-username-err', 'The site uses this word itself');
    await v.shot('add-member-username', '#add-member'); await v.axe('add-member-username'); await v.fits('add-member-username');
    await page.fill('#m-username', cfg.username);
    await page.locator('#add-member button[type=submit]').dblclick();
    await says(page, '#new-link', 'Copy the setup link now');
    const got = await values();
    expect(got.length === 1 && (await opened(got[0])) === 200, 'one working link was expected: ' + got.length);
    await row('محمد تجريبي').waitFor();
  });

  await v.step('every missing account is made in one action, each with its link', async () => {
    await press(page.locator('#everyone'), 'Make all 3 missing accounts');
    const t = await page.locator('#everyone [data-confirm]').innerText();
    expect(['Synthetic Pat (pat)', 'Synthetic Quinn (quinn)', 'Synthetic Robin (robin)'].every((x) => t.includes(x)), 'the question does not name them: ' + t);
    await v.shot('missing-accounts-question', '#everyone'); await v.axe('missing-accounts-question');
    await page.locator('#everyone [data-confirm]').getByRole('button', { name: 'Make the accounts' }).dblclick();
    await says(page, '#new-link', '3 accounts made');
    const got = await values();
    expect(got.length === 4, 'four links were expected: ' + got.length);
    for (const x of got) expect((await opened(x)) === 200, 'a link on the page does not work');
    expect(await page.isHidden('#everyone'), 'the button is still there');
    await v.shot('missing-accounts-links', '#new-link'); await v.axe('missing-accounts-links'); await v.fits('missing-accounts-links');
  });

  await v.step('the account panel asks before each change and says what it does', async () => {
    const d = page.locator('#account-desk'), ask = d.locator('[data-confirm]');
    await press(page, 'Account of Synthetic Pat'); await d.locator('h3').waitFor();
    await v.shot('account-panel', '#account-desk'); await v.axe('account-panel'); await v.fits('account-panel');
    const before = (await values()).slice();
    await press(d, 'New setup link'); await ask.filter({ hasText: 'The link they have now stops working.' }).waitFor(); await press(ask, 'Make the link');
    await says(page, '#new-link', 'New setup link for Synthetic Pat');
    const after = await values(), gone = before.filter((x) => !after.includes(x));
    expect(after.length === 4 && gone.length === 1 && (await opened(gone[0])) === 403 && (await opened(after[0])) === 200, 'the old link of Pat is still shown');
    await d.locator('select').selectOption('editor'); await press(d, 'Change role'); await ask.filter({ hasText: 'Make Synthetic Pat an editor?' }).waitFor(); await press(ask, 'Make them an editor');
    await says(page, '#account-desk [role=status]', 'Synthetic Pat is now an editor.');
    await press(d, 'Suspend'); await press(ask, 'Suspend'); await ask.getByText('Write a reason first.').waitFor();
    await v.shot('account-suspend', '#account-desk'); await v.axe('account-suspend');
    await ask.getByLabel('Reason, seen by admins only').fill('Synthetic reason'); await press(ask, 'Suspend');
    await says(page, '#account-desk [role=status]', 'Synthetic Pat is suspended');
    expect((await d.innerText()).includes('Synthetic reason') && (await values()).length === 3, 'the reason is missing, or a dead link is still shown');
    await press(d, 'Restore'); await press(ask, 'Restore'); await says(page, '#account-desk [role=status]', 'can sign in again once they have a new setup link');
    await press(d, 'Close');
    await press(page, 'Account of Synthetic Locked'); await d.getByText('Too many wrong passwords.').waitFor();
    await press(d, 'Clear the sign-in lock'); await press(ask, 'Clear the lock'); await says(page, '#account-desk [role=status]', 'can try to sign in again now');
    await press(d, 'Close');
    await press(page, 'Account of Synthetic Ada'); await d.getByText('This is your own account.').waitFor();
    expect(await d.getByRole('button', { name: 'Suspend' }).count() === 0, 'an admin can suspend their own account'); await press(d, 'Close');
  });

  await v.step('members from an import are approved together, after a look at the usernames', async () => {
    await press(page.locator('#approve-all'), 'Approve all of them');
    const f = page.locator('[data-approve]');
    expect(!(await f.locator('.field').filter({ hasText: 'A card with the same name exists' }).locator('input[type=checkbox]').isChecked()), 'a possible double is ticked');
    await f.getByLabel('Username for Synthetic Kim').fill('pat'); await press(f, 'Approve 2 and make the links');
    await f.getByText('Someone already has this username.').waitFor();
    await v.shot('approve-all', '[data-approve]'); await v.axe('approve-all'); await v.fits('approve-all');
    await f.getByLabel('Username for Synthetic Kim').fill('kim'); await f.getByRole('button', { name: 'Approve 2 and make the links' }).dblclick();
    await says(page, '#new-link', '2 members added');
    await page.waitForFunction(() => document.querySelectorAll('#pending .listing-row').length === 1);
    await row('Synthetic Kim').waitFor();
  });

  await v.step('rebuild, sign everyone out and read the log', async () => {
    const site = page.locator('#site');
    await press(site, 'Rebuild site now'); await press(site.locator('[data-confirm]'), 'Rebuild'); await says(page, '#site-msg', cfg.rebuilt);
    await press(site, 'Sign everyone out'); await v.shot('sign-everyone-out', '#site'); await v.axe('sign-everyone-out');
    await press(site.locator('[data-confirm]'), 'Sign everyone out'); await says(page, '#site-msg', 'Only this browser stays signed in');
    await page.selectOption('#log-person', 'pat'); await press(page.locator('#log-form'), 'Show the log');
    await says(page, '#log li', 'Suspended the account of Synthetic Pat.');
    await page.waitForFunction(() => [...document.querySelectorAll('#log li')].every((li) => li.textContent.includes('Pat')));
    await v.shot('audit-log', '#audit'); await v.axe('audit-log'); await v.fits('audit-log');
    await page.fill('#log-to', '2020-01-01'); await press(page.locator('#log-form'), 'Show the log'); await says(page, '#log-count', 'Nothing in the log matches.');
  });
  await v.close();
});
