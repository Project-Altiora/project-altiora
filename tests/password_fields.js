const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const { names, sizes } = require('./page_checks.js');

const TYPED = 'a wrong but long password';

async function secret(v, scope, id, name) {
  const { page } = v, form = page.locator(scope), field = form.locator(id), button = (word) => form.getByRole('button', { name: word + ' ' + name, exact: true });
  const state = () => field.evaluate((e) => ({ type: e.type, value: e.value, at: e.selectionStart, spell: e.spellcheck, caps: e.getAttribute('autocapitalize') }));
  const said = (words) => form.getByRole('status').filter({ hasText: words }).count();
  await v.step(scope + ' ' + id, async () => {
    let s = await state(); expect(s.type === 'password' && !s.spell && s.caps === 'none', 'before anybody presses anything: ' + JSON.stringify(s));
    await field.fill(TYPED); await field.evaluate((e) => e.setSelectionRange(3, 3));
    await button('Show').click(); s = await state();
    expect(s.type === 'text' && s.value === TYPED && s.at === 3, 'after Show: ' + JSON.stringify(s)); expect(await said('The ' + name + ' is shown.') === 1, 'nothing says that the ' + name + ' is shown');
    const box = await button('Hide').boundingBox(); expect(box.width >= 44 && box.height >= 44, 'the button is ' + box.width + ' by ' + box.height);
    await button('Hide').focus(); await page.keyboard.press('Space'); s = await state();
    expect(s.type === 'password' && s.value === TYPED, 'after Hide: ' + JSON.stringify(s)); expect(await said('The ' + name + ' is hidden.') === 1, 'nothing says that the ' + name + ' is hidden');
    await button('Show').press('Enter'); expect((await state()).type === 'text', 'Enter on the button does nothing');
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))); expect((await state()).type === 'password', 'leaving the page and coming back shows the ' + name);
    await button('Show').click();
  });
  return { button, state };
}

async function whole(v, what, scope) {
  const { page } = v; await v.shot(what, scope); await v.axe(what); await v.fits(what);
  for (const x of [...(await page.evaluate(sizes)).found, ...await names(page)]) out.problems.push(what + ' ' + v.width + ' ' + x);
}

async function sent(v, scope, press, field) {
  const { page } = v, [r] = await Promise.all([page.waitForRequest((x) => x.method() === 'POST'), page.locator(scope).getByRole('button', { name: press, exact: true }).click()]);
  expect((await field.state()).type === 'password', 'the password was still shown when the form was sent'); await (await r.response()).finished();
}

async function pages(browser, width) {
  const refused = [[401, '/api/account/'], [403, '/api/account/'], [422, '/api/account/']];
  const out1 = await visit(browser, { width, allowed: refused, name: 'password-out-' });
  await out1.page.goto(cfg.base + cfg.setup); await out1.page.waitForSelector('#setup:not([hidden])');
  await secret(out1, '#setup', '#a-password', 'new password'); await secret(out1, '#setup', '#a-repeat', 'repeated password'); await whole(out1, 'setup', '#setup');
  await out1.page.goto(cfg.base + '/account/'); await out1.page.waitForSelector('#signin:not([hidden])');
  const inn = await secret(out1, '#signin', '#a-password', 'password'); await whole(out1, 'sign-in', '#signin');
  await out1.step('hidden again when it is sent', async () => { await out1.page.fill('#a-username', 'pat'); await sent(out1, '#signin', 'Sign in', inn); });
  await out1.close();
  const me = await visit(browser, { width, session: cfg.session, allowed: refused, name: 'password-in-' });
  await me.page.goto(cfg.base + '/account/'); await me.page.waitForSelector('#me:not([hidden])');
  const now = await secret(me, '#password', '#a-current', 'current password'); await secret(me, '#password', '#a-new', 'new password'); await whole(me, 'change', '#password');
  await me.step('both are hidden when they are sent', async () => { await sent(me, '#password', 'Change password', now); });
  await me.step('the window that asks to sign in again', async () => {
    await me.page.evaluate(() => fetch('/api/account/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }));
    await me.page.getByRole('button', { name: 'Save my profile' }).click(); await me.page.waitForSelector('dialog.desk-dialog[open]');
    const again = await secret(me, 'dialog.desk-dialog', '#again-pass', 'password'); await me.axe('again'); await me.page.screenshot({ path: cfg.shots + '/again-password-in-' + width + '.png' });
    await sent(me, 'dialog.desk-dialog', 'Sign in', again);
  });
  await me.close();
}

async function review(browser, width) {
  const v = await visit(browser, { width, allowed: [[401, '/api/admin/']], name: 'password-review-' });
  await v.page.goto(cfg.base + '/admin/'); await secret(v, '#login', '#pw', 'review password'); await v.shot('review'); await v.axe('review'); await v.fits('review');
  await v.close();
}

run(async (browser) => { await { pages, review }[cfg.part](browser, cfg.width); });
