const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const { look, names, sizes } = require('./page_checks.js');

const press = (scope, name) => scope.getByRole('button', { name, exact: true }).click();

async function typed(v, id) {
  await v.step(id + ' takes every name', async () => {
    const box = v.page.locator(id); await box.waitFor();
    const s = await box.evaluate((e) => [e.spellcheck, e.getAttribute('autocorrect')]); expect(s[0] === false && s[1] === 'off', 'the browser may mark or change a name: ' + s);
    for (const [script, name] of Object.entries(cfg.names)) { await box.fill(''); await box.fill(name); const got = await box.inputValue(); expect(got === name, script + ': ' + [...got].length + ' of ' + [...name].length + ' characters stay'); }
  });
}

async function whole(v, what, selector, known = /^$/) {
  const { page } = v; await v.shot(what, selector); await v.axe(what); await v.fits(what);
  for (const x of [...await page.evaluate(look), ...(await page.evaluate(sizes)).found, ...await names(page)]) if (!known.test(' ' + x)) out.problems.push(what + ' ' + v.width + ' ' + x);
}

async function shown(browser, width) {
  const v = await visit(browser, { width, name: 'names-', options: { context: { reducedMotion: 'reduce' } } }), { page } = v;
  await page.goto(cfg.base + '/'); await page.locator('.faces').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await whole(v, 'home', '.team', / (has no language of its own|is spaced): <span dir="auto">م/);
  await page.goto(cfg.base + '/team/'); await whole(v, 'team', '#' + cfg.member);
  for (const id of cfg.cards) {
    await page.goto(cfg.base + '/team/#' + id); await page.reload(); await page.waitForSelector('dialog[open]'); await page.waitForFunction(() => document.querySelector('.profile .p-name').textContent && !document.querySelector('.profile').getAnimations({ subtree: true }).length); await whole(v, 'panel-' + id, undefined, / is clipped: <span class="p-name"/);
  }
  await page.goto(cfg.base + cfg.programme); await whole(v, 'programme', 'a[href$="#' + cfg.member + '"]');
  await v.close();
}

async function desks(browser, width) {
  const allowed = [[404, '/api/account/picture/']];
  const me = await visit(browser, { width, session: cfg.sessions.member, name: 'names-member-', allowed });
  await me.page.goto(cfg.base + '/account/'); await me.page.waitForSelector('#me:not([hidden])'); await me.page.waitForLoadState('networkidle'); await typed(me, '#a-name'); await whole(me, 'account', '#profile'); await me.close();
  const ed = await visit(browser, { width, session: cfg.sessions.editor, name: 'names-editor-', allowed });
  await ed.page.goto(cfg.base + '/account/editor/'); await ed.page.waitForSelector('#queue:not([hidden])'); await ed.page.selectOption('#e-member', cfg.member); await press(ed.page, 'Open the card');
  await typed(ed, '#desk-name'); await whole(ed, 'queue', '#card-desk'); await ed.close();
  const ad = await visit(browser, { width, session: cfg.sessions.admin, name: 'names-admin-', allowed }), { page } = ad;
  await page.goto(cfg.base + '/account/admin/'); await page.waitForSelector('#pending .listing-row'); await page.waitForSelector('#roster td'); await typed(ad, '#m-name');
  await press(page.locator('#pending .listing-row').first(), 'Edit'); await typed(ad, '#pending input[id^="pending-name-"]'); await whole(ad, 'admin', '#pending-box'); await ad.shot('admin-roster', '#roster');
  await press(page.locator('#pending .listing-row').first(), 'Cancel'); await page.locator('#approve-all button').click(); await whole(ad, 'admin-approve', '#pending-box'); await ad.close();
}

run(async (browser) => { await { shown, desks }[cfg.part](browser, cfg.width); });
