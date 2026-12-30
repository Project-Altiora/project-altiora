const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const at = (id) => cfg.base + '/account/listings/edit/#' + id;
const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const says = (page, text, box = '#msg') => page.locator(box).filter({ hasText: text }).waitFor({ timeout: 15000 });
const row = (page, name) => page.locator('table.kv tr').filter({ has: page.locator('th', { hasText: new RegExp('^' + name + '$') }) }).locator('td').innerText();
const flat = (s) => s.replace(/\s+/g, ' ').trim();
const NEW = ['Visa or passport costs', 'Required tests', 'Documents', 'Device and data needs', 'How payment is taken'];

async function opened(page, id) {
  await page.goto('about:blank'); await page.goto(at(id));
  await page.waitForSelector('#desk:not([hidden]) #view [data-part]', { timeout: 15000 });
}

async function forVisitors(browser, width) {
  const v = await visit(browser, { width }), { page } = v;
  const cards = () => page.$$eval('#cards .opp', (cs) => cs.filter((c) => !c.hidden).map((c) => c.dataset.id).sort().join(' '));
  const found = async (q) => { await page.goto(cfg.base + '/opportunities/?q=' + encodeURIComponent(q)); await page.waitForFunction(() => document.getElementById('count').textContent.includes(' of ')); return cards(); };
  const asked = async (q) => {
    await page.goto(cfg.base + '/start/'); await page.fill('#ask-q', q);
    await page.waitForFunction(() => document.querySelector('#ask-results').children.length > 0);
    return page.$$eval('#ask-results a.result', (as) => as.map((a) => [a.querySelector('small').textContent, new URL(a.href).pathname.split('/')[2]]).filter((x) => x[0] === 'Listing').map((x) => x[1]).sort().join(' '));
  };
  await v.step('the page of a listing with a required test', async () => {
    await page.goto(cfg.base + '/opportunities/course-with-a-test/');
    expect(flat(await row(page, 'Required tests')) === 'Needed: USD 250 A synthetic English test.', 'the test shows as ' + flat(await row(page, 'Required tests')));
    expect(await row(page, 'How payment is taken') === 'Card only', 'payment shows as ' + await row(page, 'How payment is taken'));
    expect(!(await page.textContent('.opp-top')).includes('No costs'), 'it still says No costs');
    await v.fits('costs-listing'); await v.shot('costs-listing', 'h2:has-text("What it costs")'); await v.axe('costs-listing');
    await page.goto(cfg.base + '/opportunities/yale-young-global-scholars-2027/');
    for (const name of NEW) expect(await row(page, name) === 'Not stated', name + ' shows as ' + await row(page, name));
    await v.shot('costs-not-stated', 'h2:has-text("What it costs")');
  });
  await v.step('the cost filter', async () => {
    await page.goto(cfg.base + '/opportunities/');
    const total = await page.$$eval('#cards .opp', (cs) => cs.length);
    expect(total === cfg.listings, total + ' listings');
    if (width < 960) await page.click('#filters-toggle');
    await page.check('[name=cost][value=free]');
    expect(await cards() === 'free-course', 'No costs at all shows ' + await cards());
    await page.uncheck('[name=cost][value=free]'); await page.check('[name=cost][value=noappfee]');
    const free = await cards();
    expect(free.includes('course-with-a-test') && free.includes('free-course') && !free.includes('yale'), 'Free to apply shows ' + free);
    const cost = async (id) => flat(await page.locator('#o-' + id + ' .facts-row span', { hasText: /^Cost:/ }).first().evaluate((e) => e.textContent));
    expect(await cost('course-with-a-test') === 'Cost: Free to apply; required tests: USD 250', await cost('course-with-a-test'));
    expect((await cost('yale-young-global-scholars-2027')).includes('tuition or fees: USD 7,500'), await cost('yale-young-global-scholars-2027'));
    await page.click('#reset');
    if (width < 960) await page.click('#filters-toggle');
    await v.shot('costs-card', '#o-yale-young-global-scholars-2027'); await v.axe('costs-card'); await v.fits('costs-card');
  });
  await v.step('the word free, in English and Arabic, finds only what costs nothing', async () => {
    for (const q of ['free', 'مجاني', 'مجانا', 'no cost']) {
      expect(await found(q) === 'free-course', 'the finder shows for ' + q + ': ' + await cards());
      const said = await asked(q);
      expect(said === 'free-course', 'Start here shows for ' + q + ': ' + said);
    }
    for (const q of ['free courses', 'course مجاني']) {
      expect(await found(q) === 'free-course', 'the finder shows for ' + q + ': ' + await cards());
      const said = await asked(q);
      expect(said === 'free-course', 'Start here shows for ' + q + ': ' + said);
    }
    expect((await found('courses free to apply')).split(' ').length === 3, 'free to apply finds ' + await cards());
    expect((await asked('courses free to apply')).split(' ').length === 3, 'Start here differs for free to apply');
  });
  await v.step('when nothing is free, both pages say so and lead on', async () => {
    expect(await asked('free internships') === 'un-secretariat-internship', 'Start here shows nothing to go on with');
    expect((await page.textContent('#ask-results > p')).startsWith('No listing fits the cost you asked for.'), 'nothing says these are not free');
    await v.shot('costs-start-none'); await v.axe('costs-start-none'); await v.fits('costs-start-none');
    await page.click('#ask-results a.btn'); await page.waitForFunction(() => document.getElementById('count')?.textContent.includes(' of '));
    expect(await cards() === 'un-secretariat-internship' && await page.inputValue('#q') === 'internships', 'the button leads to ' + page.url());
    expect(await found('free internships') === '', 'the finder shows for free internships: ' + await cards());
    await v.shot('costs-finder-none', '#count');
    await press(page, 'Remove the cost filters');
    expect(await cards() === 'un-secretariat-internship' && await page.inputValue('#q') === 'internships', 'the button left ' + await page.inputValue('#q') + ': ' + await cards());
  });
  await v.close();
}

async function before(browser, width) {
  const v = await visit(browser, { width, session: cfg.editor }), { page } = v;
  await v.step('the fields wait under Not shown on the site', async () => {
    await opened(page, cfg.id);
    expect(!(await page.textContent('#view')).includes('Required tests'), 'the listing shows a row visitors do not see');
    const box = page.locator('#hidden-fields details');
    await box.locator('summary').click();
    const test = box.getByRole('group', { name: 'Required tests' });
    await v.shot('costs-editor-before', '#hidden-fields details'); await v.axe('costs-editor-before'); await v.fits('costs-editor-before');
    await test.getByLabel('Required tests', { exact: true }).selectOption({ label: 'Needed' });
    await test.getByLabel('Amount').fill('٢٥٠'); await test.getByLabel('Amount').blur();
    await box.getByLabel('How payment is taken').fill('Card only'); await box.getByLabel('How payment is taken').blur();
    await page.waitForFunction(() => !document.querySelector('#view').textContent.includes('No costs'));
    await page.check('#tick'); await press(page, 'Save and publish'); await says(page, 'Published');
  });
  await v.close();
}

async function after(browser, width) {
  let v = await visit(browser, { width, session: cfg.editor }), { page } = v;
  await v.step('an editor changes them where they stand', async () => {
    await opened(page, cfg.id);
    expect(await page.locator('#hidden-fields details').count() === 0, 'the fields are in two places');
    for (const [part, fill] of [['costs.visa', async (p) => { await p.getByLabel('Visa or passport costs', { exact: true }).last().selectOption({ label: 'Must pay' }); await p.getByLabel('Amount').fill('160'); await p.getByLabel('Currency').fill('USD'); await p.getByLabel('Notes shown under it').fill('A synthetic visa.'); }],
      ['payment', async (p) => p.getByRole('textbox').fill('Bank transfer')]]) {
      await page.click(`[data-edit="${part}"]`);
      const panel = page.locator(`[data-panel="${part}"]`); await panel.waitFor(); await fill(panel);
      if (part === 'costs.visa') { await v.shot('costs-editor-after', '[data-panel]'); await v.axe('costs-editor-after'); await v.fits('costs-editor-after'); }
      await panel.getByRole('button', { name: 'Done' }).click(); await panel.waitFor({ state: 'detached' });
    }
    expect((await page.textContent('#view')).includes('You pay: USD 160'), 'the change is not shown in the listing');
    await page.check('#tick'); await press(page, 'Save and publish'); await says(page, 'Published');
  });
  await v.close();
  v = await visit(browser, { width, session: cfg.member }); page = v.page;
  await v.step('a member sees them when adding a listing', async () => {
    await page.goto(cfg.base + '/account/listings/'); await page.waitForSelector('#lists:not([hidden])');
    await page.fill('#s-address', 'https://example.org/costs-' + width); await page.click('#start button[type=submit]');
    await page.waitForSelector('#listing:not([hidden])');
    await page.selectOption('[name="costs.tests"]', { label: 'Needed' }); await page.fill('[name=payment]', 'Card only');
    await v.shot('costs-form', '#sec-costs'); await v.axe('costs-form'); await v.fits('costs-form');
    await press(page, 'Save the draft');
    await page.waitForFunction(() => /Saved at/.test(document.getElementById('autosave').textContent), null, { timeout: 15000 });
    await page.reload(); await page.waitForSelector('#lists:not([hidden])');
    await page.locator('#drafts button', { hasText: 'Continue' }).first().click(); await page.waitForSelector('#listing:not([hidden])');
    expect(await page.inputValue('[name="costs.tests"]') === 'required' && await page.inputValue('[name=payment]') === 'Card only', 'the draft came back without them');
  });
  await v.close();
}

run(async (browser) => {
  if (cfg.part === 'public') for (const width of [390, 1440]) await forVisitors(browser, width);
  if (cfg.part === 'before') await before(browser, cfg.width);
  if (cfg.part === 'after') await after(browser, cfg.width);
});
