const { cfg, expect, visit, run } = require('./browser_kit.js');
const text = (page, sel) => page.locator(sel).first().innerText();
const press = (scope, name, exact = true) => scope.getByRole('button', { name, exact }).click();
const settled = (page, sel, words) => page.locator(sel).filter({ hasText: words }).first().waitFor({ timeout: 20000 });

async function queue(browser, width) {
  const v = await visit(browser, { width, session: cfg.editor, allowed: [[422, '/api/editor/profiles/']] }), { page } = v;
  await page.goto(cfg.base + '/account/editor/');
  await page.waitForSelector('#queue:not([hidden])');
  const row = (id) => page.locator('[data-submission="' + id + '"]');
  await v.step('a new picture is cropped and approved in the queue', async () => {
    const r = row(cfg.picture);
    await page.waitForFunction((id) => [...document.querySelectorAll('[data-submission="' + id + '"] img.answer-pic')].every((i) => i.naturalWidth > 0), cfg.picture);
    expect(!await page.evaluate(() => !!window.AltioraAvatar), 'the picture tool is fetched before anybody needs it');
    await page.route('**/assets/avatar.*.js', (t) => t.abort());
    await press(r, 'Edit picture'); await r.getByText('The picture tool could not be loaded. Check the connection and try again.').waitFor();
    await page.unroute('**/assets/avatar.*.js');
    await press(r, 'Edit picture');
    const crop = r.locator('[data-crop]'); await crop.waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('.picture-edit button')].some((b) => b.textContent === 'Use this picture' && !b.disabled));
    await r.locator('[data-zoom]').fill('1.6'); await crop.focus(); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    await v.shot('queue-crop', '[data-submission="' + cfg.picture + '"]'); await v.axe('queue-crop'); await v.fits('queue-crop');
    await press(r, 'Approve and publish');
    await r.getByText('Finish the picture first').waitFor();
    await press(r, 'Use this picture'); await r.getByText('Edited. This is the picture that will be published.').waitFor();
    await press(r, 'Approve and publish');
    await settled(page, '#msg', 'Approved. The site was updated.');
    await row(cfg.picture).waitFor({ state: 'detached' });
  });
  await v.step('words are compared, then refused with a reason', async () => {
    const r = row(cfg.words), t = await r.innerText();
    expect(t.includes('New introduction: ') && t.includes('On the card now: '), 'old and new are not side by side: ' + t);
    await press(r, 'Do not publish'); await r.getByLabel('Reason, shown to the member').fill('Please leave out the money part.');
    await v.shot('queue-reason', '[data-submission="' + cfg.words + '"]'); await v.axe('queue-reason');
    await r.locator('[data-confirm]').getByRole('button', { name: 'Do not publish' }).click();
    await settled(page, '#msg', 'Not published.');
  });
  await v.step('an editor opens the card and corrects the words', async () => {
    await page.selectOption('#e-member', cfg.id); await press(page, 'Open the card');
    const d = page.locator('#card-desk'); await d.locator('h3').waitFor();
    await v.shot('card-desk', '#card-desk'); await v.axe('card-desk'); await v.fits('card-desk');
    await d.getByLabel('Statement', { exact: true }).fill('Short'); await press(d, 'Save the words');
    await d.getByText('Please write at least 20 characters.').waitFor();
    await d.getByLabel('Statement', { exact: true }).fill('A corrected synthetic statement, long enough.');
    await d.getByLabel('Introduction', { exact: true }).fill('Add me on Snapchat, synthetic.v is my name there.');
    await press(d, 'Save the words'); await d.getByText('The safety check stopped on this.').waitFor();
    await v.shot('card-flagged', '#card-desk [data-confirm]'); await v.axe('card-flagged');
    await press(d, 'Go back'); await d.getByLabel('Introduction', { exact: true }).fill('A corrected introduction.');
    await press(d, 'Save the words'); await settled(page, '[data-desk-msg]', 'Saved. The site was updated.');
  });
  await v.step('typed words are never thrown away without asking', async () => {
    const d = page.locator('#card-desk');
    await d.getByLabel('Introduction', { exact: true }).fill('Not saved yet.');
    await press(d, 'Close this card'); await d.getByText('You have changes that are not saved.').waitFor(); await press(d, 'Keep editing');
    await page.selectOption('#e-member', 'sophia'); await press(page, 'Open the card'); await d.getByText('You have changes that are not saved.').waitFor(); await press(d, 'Keep editing');
    expect(await d.getByLabel('Introduction', { exact: true }).inputValue() === 'Not saved yet.', 'the words were lost');
    await d.getByLabel('Introduction', { exact: true }).fill('A corrected introduction.');
  });
  await v.step('a part is hidden, the picture removed and earlier words brought back', async () => {
    const d = page.locator('#card-desk');
    await press(d, 'Hide: activities'); await settled(page, '[data-desk-msg]', 'Hidden. The site was updated.');
    await d.getByRole('button', { name: 'Show again: activities' }).waitFor();
    await press(d, 'Remove the picture'); await d.locator('[data-confirm]').getByRole('button', { name: 'Remove the picture' }).click();
    await d.getByText('This card has no picture.').waitFor();
    await press(d, 'Show earlier words'); await d.locator('.listing-row').first().waitFor();
    await v.shot('card-versions', '#card-desk .listing-rows'); await v.axe('card-versions'); await v.fits('card-versions');
    await d.locator('.listing-row').filter({ hasText: 'A synthetic introduction.' }).first().getByRole('button', { name: 'Bring these words back' }).click();
    await settled(page, '[data-desk-msg]', 'Saved. The site was updated.');
    expect(await d.getByLabel('Introduction', { exact: true }).inputValue() === 'A synthetic introduction.', 'the earlier words are not back');
    await press(d, 'Close this card'); expect(await d.isHidden(), 'the card did not close');
  });
  await v.close();
}

async function own(browser, width) {
  const v = await visit(browser, { width, session: cfg.member, allowed: [[401, '/api/account/']], name: 'member-' }), { page } = v;
  await page.goto(cfg.base + '/account/');
  await page.waitForSelector('#me:not([hidden])');
  await v.step('the member sees what waits, what was decided and who changed what', async () => {
    const t = await text(page, '#card-state');
    for (const words of ['Your card is on the Team page.', 'Waiting for an editor', 'Your new picture, sent', 'Last decision', 'Your words were not published on', 'Please leave out the money part.', 'Your activities were hidden by Synthetic Sophia on'])
      expect(t.includes(words), 'the card section does not say: ' + words + ' in ' + t);
    expect(await page.getAttribute('#card-state a', 'href') === '../team/#' + cfg.id, 'no link to the card');
    await page.waitForFunction(() => [...document.querySelectorAll('.own-picture img')].length === 1 && document.querySelector('.own-picture img').naturalWidth > 0);
    await page.locator('#card-state summary').filter({ hasText: 'What the team changed' }).click();
    const list = await page.locator('#card-state details.card-part').innerText();
    expect(list.includes('Synthetic Sophia changed your') && list.includes('removed your picture') && list.includes('hid your activities'), list);
    await v.shot('own-card', '#card'); await v.axe('own-card'); await v.fits('own-card');
  });
  await v.step('signing in again keeps what was typed, and the message is true', async () => {
    await page.fill('#a-bio', 'Typed before the session ended.');
    await page.evaluate(() => fetch('/api/account/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }));
    await press(page, 'Save my profile'); await page.waitForSelector('dialog.desk-dialog[open]');
    await page.fill('#again-pass', cfg.password); await page.locator('dialog.desk-dialog').getByRole('button', { name: 'Sign in' }).click();
    await settled(page, '#profile-done', 'Saved. Your profile is updated on the site.');
    await page.locator('[name=activity]').first().fill('Rowing club ' + width); await press(page, 'Save my profile');
    await settled(page, '#profile-done', 'An editor has hidden your activities, so that part is not on the site.');
    expect(await page.inputValue('#a-bio') === 'Typed before the session ended.', 'the words were lost');
  });
  await v.close();
}

async function area(browser, width) {
  const v = await visit(browser, { width, session: cfg.admin, name: 'admin-' }), { page } = v;
  await page.goto(cfg.base + '/account/admin/');
  await page.waitForSelector('#pending .listing-row');
  await v.step('a row from an import is corrected before approval', async () => {
    const r = page.locator('#pending .listing-row').filter({ hasText: 'Synthetik Row ' + width });
    await press(r, 'Edit'); await r.getByLabel('Name to show').fill('Synthetic Row ' + width); await press(r, 'Add a programme');
    await v.shot('pending-edit', '#pending-box'); await v.axe('pending-edit'); await v.fits('pending-edit');
    await press(r, 'Save'); await settled(page, '#msg', 'Saved. Synthetic Row ' + width + ' still waits');
    await page.locator('#pending b').filter({ hasText: 'Synthetic Row ' + width }).waitFor();
  });
  await v.step('the roster opens the same card editor', async () => {
    await press(page, 'Edit the card of Synthetic Victoria');
    const d = page.locator('#card-desk'); await d.locator('h3').filter({ hasText: 'Synthetic Victoria' }).waitFor();
    await press(d, 'Show again: activities'); await settled(page, '[data-desk-msg]', 'Shown again. The site was updated.');
    await v.shot('roster-card', '#card-desk'); await v.axe('roster-card');
  });
  await v.close();
}

run(async (browser) => { await { queue, own, area }[cfg.part](browser, cfg.width); });
