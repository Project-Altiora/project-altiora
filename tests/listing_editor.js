const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const at = (id) => cfg.base + '/account/listings/edit/#' + id;
const opened = async (page, id) => { await page.goto('about:blank'); await page.goto(at(id)); await page.waitForSelector('#desk:not([hidden]) #view [data-part], #desk:not([hidden]) #view .detail', { timeout: 15000 }); };
const says = (page, text, box = '#msg') => page.locator(box).filter({ hasText: text }).waitFor({ timeout: 15000 });
const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const edit = async (page, part) => { await page.click(`[data-edit="${part}"]`); await page.waitForSelector(`[data-panel="${part}"]`); return page.locator(`[data-panel="${part}"]`); };
const done = async (page, part) => { await page.locator(`[data-panel="${part}"]`).getByRole('button', { name: 'Done' }).click(); await page.waitForSelector(`[data-panel="${part}"]`, { state: 'detached' }); };
const text = (page, sel) => page.textContent(sel);

async function everyFile(browser) {
  const v = await visit(browser, { width: 1440, session: cfg.editor, name: 'files-' }), { page } = v;
  for (const id of cfg.files) {
    const went = await v.step('every part of ' + id + ' opens and closes', async () => {
      await opened(page, id);
      const keys = await page.$$eval('[data-edit]', (bs) => bs.map((b) => b.dataset.edit));
      expect(keys.length >= 24, id + ' has only ' + keys.length + ' parts to edit');
      for (const k of keys) { await edit(page, k); await done(page, k); }
      expect((await text(page, '#what-happens')).includes('Nothing is changed yet'), 'opening every part changed something in ' + id + ': ' + await text(page, '#what-happens'));
      await press(page, 'Save');
      await says(page, 'Nothing is changed');
      const quotes = await page.locator('#view .evidence li').count();
      expect(quotes === cfg.evidence[id], id + ' shows ' + quotes + ' evidence quotes instead of ' + cfg.evidence[id]);
      const notes = page.locator('#hidden-fields').getByLabel('Editor notes');
      await notes.fill((await notes.inputValue()) + ' Checked by the test.');
      await notes.blur();
      await page.waitForFunction(() => /are saved and the listing keeps waiting/.test(document.getElementById('what-happens').textContent), null, { timeout: 10000 });
      await press(page, 'Save');
      await says(page, 'Saved. It goes live');
    });
    if (!went) break;
  }
  await v.close();
}

async function editing(browser, width) {
  const v = await visit(browser, { width, session: cfg.editor, allowed: [[409, '/api/listings/'], [502, '/api/listings/']] }), { page } = v;
  const there = await v.step('the page shows the listing as visitors see it, with missing values marked', async () => {
    await opened(page, 'live-one-' + width);
    const missing = Number(await page.getAttribute('[data-missing-count]', 'data-missing-count'));
    expect(missing > 3 && missing === await page.locator('#view [data-missing]').count(), 'the count of missing values is ' + missing);
    expect(await page.locator('#view .lp-gap').count() === missing, 'a missing value is marked by its outline alone');
    expect((await text(page, '#bar')).includes('On the site'), 'the state is not named');
    await v.fits('listing-editor'); await v.shot('listing-editor'); await v.axe('listing-editor');
  });
  if (!there) return v.close();
  await v.step('a value is changed where it stands and the warning comes before Save', async () => {
    const p = await edit(page, 'commitment');
    await p.getByLabel('Time it takes').fill('About three hours a week');
    await v.shot('listing-editor-open', '[data-panel]'); await v.axe('listing-editor-open'); await v.fits('listing-editor-open');
    await page.keyboard.press('Enter');
    await says(page, 'not saved yet');
    expect((await text(page, '#view')).includes('About three hours a week'), 'the change is not shown in the listing');
    expect(await page.evaluate(() => document.activeElement.dataset.edit === 'commitment'), 'focus did not return to the changed part');
    expect((await text(page, '#what-happens')).includes('comes off the site'), 'no warning that the listing comes off the site');
    expect(await text(page, '#save') === 'Save and take it off the site', 'the button says ' + await text(page, '#save'));
    await v.shot('listing-editor-save', '#save-box'); await v.axe('listing-editor-save');
  });
  await v.step('a blocking problem is named where it is', async () => {
    let p = await edit(page, 'apply_url');
    await p.getByLabel('Where to apply').fill('http://example.org/apply');
    await done(page, 'apply_url');
    await page.locator('#view .lp-problem').filter({ hasText: 'https://' }).waitFor({ timeout: 5000 });
    expect(await page.locator('[data-problems]').count() === 1, 'the problem is not listed at the top');
    expect(!(await page.isVisible('#tick-box')), 'a listing with a problem offers the tick');
    await v.shot('listing-editor-problem', '#bar'); await v.axe('listing-editor-problem');
    p = await edit(page, 'apply_url');
    await p.getByLabel('Where to apply').fill(cfg.apply);
    await done(page, 'apply_url');
    expect(await page.locator('#view .lp-problem').count() === 0, 'the problem stayed after it was put right');
  });
  await v.step('evidence is added and removed', async () => {
    const p = await edit(page, 'evidence');
    await p.getByRole('button', { name: 'Add another' }).click();
    await p.getByLabel('What it proves').last().fill('cost');
    await p.getByLabel('Exact words from the page').last().fill('There is no fee.');
    await p.getByLabel('Page address').last().fill('https://example.org/cost');
    await done(page, 'evidence');
    expect((await text(page, '#view .evidence')).includes('There is no fee.'), 'the new quote is not shown');
  });
  await v.step('Close warns before it throws changes away', async () => {
    await press(page, 'Close');
    await page.waitForSelector('#save-box [data-confirm]');
    await v.shot('listing-editor-close', '#save-box'); await v.axe('listing-editor-close');
    await press(page, 'Keep editing');
    expect((await text(page, '#view')).includes('About three hours a week'), 'the changes were thrown away');
  });
  await v.step('a lost connection and an odd reply say so and keep the changes', async () => {
    const path = '**/api/listings/live-one-' + width;
    await page.route(path, (r) => r.abort());
    await press(page, 'Save and take it off the site');
    await says(page, 'The connection failed. Nothing was saved.');
    await page.unroute(path);
    await page.route(path, (r) => r.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' }));
    await press(page, 'Save and take it off the site');
    await says(page, 'could not read');
    await page.unroute(path);
    expect((await text(page, '#view')).includes('About three hours a week'), 'the changes were lost');
    expect(!(await page.isDisabled('#save')), 'Save stayed switched off');
  });
  await v.step('someone else\u2019s change gets the reload message', async () => {
    const version = await page.evaluate(async (id) => (await (await fetch('/api/listings/' + id + '/page')).json()).listing, 'live-one-' + width);
    await page.evaluate(async ([id, l]) => fetch('/api/listings/' + id, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ record: { ...l.record, summary: 'Changed in another window.' }, version: l.version, verify: true, confirm: true }) }), ['live-one-' + width, version]);
    await press(page, 'Save and take it off the site');
    await says(page, 'Someone changed this listing');
    await v.shot('listing-editor-conflict', '#save-box'); await v.axe('listing-editor-conflict');
    await press(page, 'Reload the listing without my changes');
    await page.waitForFunction(() => document.getElementById('view').textContent.includes('Changed in another window.'), null, { timeout: 10000 });
  });
  await v.step('ticked and saved, it stays on the site', async () => {
    const p = await edit(page, 'title');
    await p.getByLabel('Title').fill('A new title from the editor ' + width);
    await done(page, 'title');
    await page.check('#tick');
    expect(await text(page, '#save') === 'Save and publish', 'the button says ' + await text(page, '#save'));
    await press(page, 'Save and publish');
    await says(page, 'Published');
  });
  await v.step('an editor publishes past the flags they read', async () => {
    await opened(page, 'flagged-one-' + width);
    await page.waitForSelector('#save-notes [name=accept]');
    await page.check('#tick'); await page.check('#save-notes [name=accept]');
    await v.shot('listing-editor-flags', '#save-box'); await v.axe('listing-editor-flags');
    await press(page, 'Verify and publish');
    await says(page, 'Published');
  });
  await v.close();
}

async function allListings(browser, width) {
  const v = await visit(browser, { width, session: cfg.editor }), { page } = v, row = (id) => page.locator('#all-listings > [data-listing="' + id + '"]');
  await v.step('All listings finds, hides, releases and archives', async () => {
    await page.goto(cfg.base + '/account/admin/');
    await page.waitForSelector('#all-listings > .listing-row', { timeout: 15000 });
    await v.shot('all-listings', '#listings'); await v.axe('all-listings'); await v.fits('all-listings');
    await page.fill('#all-find', 'HIDE ME ' + width);
    expect(await page.locator('#all-listings > .listing-row').count() === 1, 'the search found something else');
    const id = 'hide-me-' + width, r = row(id);
    expect(/shown values? (is|are) missing/.test(await r.textContent()) && /Next check due by/.test(await r.textContent()), 'the row does not show its missing values and next check');
    await r.getByRole('button', { name: 'Hide', exact: true }).click();
    await r.locator('[data-confirm] input').fill('The page has gone.');
    await v.shot('all-listings-hide', '#all-form'); await v.axe('all-listings-hide');
    await r.getByRole('button', { name: /^Hide \u201c/ }).click();
    await says(page, 'Hidden: Hide me', '#all-msg');
    expect(await r.getAttribute('data-state') === 'held' && (await r.textContent()).includes('The page has gone.'), 'the row does not say who hid it and why');
    await r.getByRole('button', { name: 'Release' }).click();
    await says(page, 'is released', '#all-msg');
    await page.fill('#all-find', '');
    await page.selectOption('#all-state', 'closed');
    expect(await page.locator('#all-listings > .listing-row').count() === 2, 'the closed listings are not listed');
    expect(await page.locator('#all-listings').getByRole('button', { name: /[Vv]erify/ }).count() === 0, 'a closed listing offers Verify');
    await page.click('#archive-closed');
    await v.shot('all-listings-closed', '#all-form'); await v.axe('all-listings-closed');
    await page.getByRole('button', { name: 'Archive all 2' }).click();
    await says(page, '2 closed listings archived', '#all-msg');
  });
  await v.close();
}

async function member(browser, width) {
  const v = await visit(browser, { width, session: cfg.member, name: 'member-', allowed: [[401, '/api/']] }), { page } = v;
  const reads = await v.step('a member reads someone else\u2019s listing before the tick, and cannot edit it', async () => {
    await page.goto(cfg.base + '/account/listings/');
    const r = page.locator('#queue [data-listing="to-read-' + width + '"]'); await r.waitFor({ timeout: 15000 });
    expect(await r.getByRole('checkbox').count() === 0, 'the tick shows before the listing is read');
    await r.getByRole('button', { name: 'Read it, then verify' }).click();
    await r.getByRole('checkbox', { name: 'I opened this page today' }).waitFor({ timeout: 10000 });
    expect(await r.locator('.evidence li').count() === cfg.quotes && await r.locator('.evidence a[href^="https://"]').count() === cfg.quotes, 'not every quote and link is shown');
    await v.shot('member-reads', '#queue [data-listing="to-read-' + width + '"]'); await v.axe('member-reads'); await v.fits('member-reads');
    await r.getByRole('button', { name: 'Verify and publish' }).click();
    await r.getByText('Tick the box first.').waitFor();
    await r.getByRole('checkbox', { name: 'I opened this page today' }).check();
    await r.getByRole('button', { name: 'Verify and publish' }).click();
    await says(page, 'Published: To read', '#done');
    expect(await page.locator('[data-listing="closed-mine-' + width + '"]').getByRole('button', { name: /[Vv]erify/ }).count() === 0, 'a closed listing offers Verify');
    await page.goto(at('someone-elses'));
    await page.waitForSelector('#desk:not([hidden])');
    expect(await page.locator('[data-edit]').count() === 0 && !(await page.isVisible('#hidden-part')), 'a member can edit someone else\u2019s listing');
  });
  if (!reads) return v.close();
  await v.step('a check that is due has the tick and Verify again', async () => {
    await page.goto(cfg.base + '/account/listings/');
    const r = page.locator('#checks .listing-row').filter({ hasText: 'Check due ' + width }); await r.waitFor({ timeout: 15000 });
    await r.getByRole('button', { name: 'Read it, then verify again' }).click();
    await r.getByRole('checkbox', { name: 'I opened this page today' }).check();
    await v.shot('member-verify-again', '#checks'); await v.axe('member-verify-again');
    await r.getByRole('button', { name: 'Verify again', exact: true }).click();
    await says(page, 'Checked again: Check due', '#done');
  });
  await v.step('signing in again after the session ended keeps what was typed', async () => {
    await opened(page, 'mine-' + width);
    const p = await edit(page, 'commitment');
    await p.getByLabel('Time it takes').fill('Typed before the session ended');
    await done(page, 'commitment');
    await page.evaluate(() => fetch('/api/account/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }));
    await press(page, 'Save');
    await page.waitForSelector('dialog.desk-dialog[open]', { timeout: 10000 });
    await v.shot('sign-in-again'); await v.axe('sign-in-again');
    await page.fill('#again-user', cfg.memberId); await page.fill('#again-pass', cfg.password);
    await page.locator('dialog.desk-dialog').getByRole('button', { name: 'Sign in' }).click();
    await says(page, 'Saved. It goes live');
    expect((await text(page, '#view')).includes('Typed before the session ended'), 'what was typed was lost');
  });
  await v.close();
}

run(async (browser) => {
  if (cfg.part === 'files') { await everyFile(browser); if (out.problems.length) return; const v = await visit(browser, { width: 1440, session: cfg.editor, name: 'files-' }); await opened(v.page, cfg.files[0]); await v.axe('file'); await v.close(); return; }
  if (cfg.part === 'editing') await editing(browser, cfg.width);
  if (cfg.part === 'all') await allListings(browser, cfg.width);
  if (cfg.part === 'member') await member(browser, cfg.width);
});
