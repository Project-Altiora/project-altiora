const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const { all, names, sizes } = require('./page_checks.js');

const WATCH = () => { window.used = []; for (const kind of ['keydown', 'wheel', 'dragstart']) addEventListener(kind, () => used.push(kind), true); addEventListener('pointermove', (e) => { if (e.buttons) used.push('drag'); }, true); };
const near = (a, b) => Math.abs(a - b) <= 6;

async function editor(v, root) {
  const { page } = v, box = page.locator(root), button = (name) => box.getByRole('button', { name, exact: true });
  const stuck = async (name) => (await button(name).getAttribute('aria-disabled')) === 'true';
  const tap = async (name, times = 1) => { for (let i = 0; i < times; i++) { await button(name).tap({ force: await stuck(name) }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); } };
  const at = () => box.locator('[data-crop] canvas').evaluate((c) => [...c.getContext('2d').getImageData(360, 360, 1, 1).data].slice(0, 2));
  const told = () => box.locator('[data-told]').innerText();
  return { page, box, button, tap, at, told, zoom: async () => +(await box.locator('[data-zoom]').inputValue()), stuck };
}

async function checked(v, what, root) {
  const { page } = v; await v.axe(what); await v.fits(what);
  for (const x of [...(await page.evaluate(sizes)).found, ...await names(page)]) out.problems.push(what + ' ' + v.width + ' ' + x);
  const small = await page.locator(root + ' button:visible').evaluateAll((list) => list.filter((b) => b.getBoundingClientRect().width < 44 || b.getBoundingClientRect().height < 44).map((b) => b.outerHTML.slice(0, 100)));
  expect(!small.length, 'a button is smaller than 44 by 44: ' + small);
}

const touch = (width, session, name) => ({ width, session, name, options: { context: { hasTouch: true } }, allowed: [[401, '/api/account/']] });

async function member(browser, width) {
  const v = await visit(browser, touch(width, cfg.member, 'taps-member-')), { page } = v, ROOT = '#picture .avatar-editor';
  await page.addInitScript(WATCH); await page.goto(cfg.base + '/account/'); await page.waitForSelector('#me:not([hidden])'); await page.waitForLoadState('networkidle');
  const e = await editor(v, ROOT);
  const choose = async (tap) => { const [file] = await Promise.all([page.waitForEvent('filechooser'), tap()]); await file.setFiles(cfg.photo); await e.box.locator('[data-crop]').waitFor(); await page.waitForTimeout(200); };
  await v.step('a tap on each arrow moves the picture that way', async () => {
    await choose(() => page.locator(ROOT + ' label', { hasText: 'Choose a picture' }).tap());
    const middle = await e.at(); expect(near(middle[0], 127) && near(middle[1], 127), 'the picture does not start in the middle: ' + middle);
    expect(await e.stuck('Move up') && await e.stuck('Move down') && !(await e.stuck('Move left')) && !(await e.stuck('Move right')), 'a wide picture can move sideways only');
    await e.tap('Move left'); const left = await e.at(); expect(left[0] > middle[0] + 8 && near(left[1], middle[1]), 'Move left: ' + middle + ' to ' + left);
    await e.tap('Move right', 2); const right = await e.at(); expect(right[0] < middle[0] - 8, 'Move right: ' + left + ' to ' + right);
    await e.tap('Move up'); expect(/cannot move further that way.*Zoom in/.test(await e.told()), 'nothing says why it does not move: ' + await e.told());
    await e.tap('Zoom in', 5); expect(near(await e.zoom() * 10, 20) && !(await e.stuck('Move up')), 'five taps should zoom to 2: ' + await e.zoom());
    expect(await e.box.locator('[data-zoom]').getAttribute('aria-valuetext') === '2 times', 'the slider does not say how far it is zoomed');
    const deep = await e.at(); await e.tap('Move up', 2); const up = await e.at(); expect(up[1] > deep[1] + 8 && near(up[0], deep[0]), 'Move up: ' + deep + ' to ' + up);
    await e.tap('Move down', 4); const down = await e.at(); expect(down[1] < deep[1] - 8, 'Move down: ' + up + ' to ' + down);
    await v.shot('editor', ROOT); await checked(v, 'editor', ROOT);
  });
  await v.step('the limits are said, and the way back works', async () => {
    await e.tap('Move left', 40); expect(await e.stuck('Move left'), 'the picture leaves the circle'); await e.tap('Move left'); expect(/cannot move further/.test(await e.told()), await e.told());
    await e.tap('Zoom in', 20); expect(await e.zoom() === 4 && await e.stuck('Zoom in'), 'the zoom passes its limit: ' + await e.zoom()); await e.tap('Zoom in'); expect(/closest/.test(await e.told()), await e.told());
    await e.tap('Zoom out', 20); expect(await e.zoom() === 1 && await e.stuck('Zoom out'), 'the zoom passes its other limit'); await e.tap('Zoom out'); expect(/fills the circle/.test(await e.told()), await e.told());
    await e.tap('Zoom in', 3); await e.tap('Reset position'); const back = await e.at(); expect(await e.zoom() === 1 && near(back[0], 127) && near(back[1], 127), 'Reset position: ' + back);
    await choose(() => e.button('Choose another picture').tap()); await e.tap('Remove this picture'); expect(await e.box.locator('[data-crop]').isHidden() && await page.locator(ROOT + ' label', { hasText: 'Choose a picture' }).isVisible(), 'the picture is still there');
  });
  await v.step('the picture placed by taps is the one that is sent', async () => {
    await choose(() => page.locator(ROOT + ' label', { hasText: 'Choose a picture' }).tap());
    await e.tap('Zoom in', 5); await e.tap('Move left', 4); await e.tap('Move up', 3); out.data.sent = await e.at();
    await page.getByRole('button', { name: 'Send my new picture' }).tap(); await page.locator('#picture-done').filter({ hasText: 'An editor will check your new picture' }).waitFor();
    const used = await page.evaluate(() => window.used); expect(!used.length, 'more than taps was used: ' + used);
  });
  await v.close();
}

async function queue(browser, width) {
  const v = await visit(browser, touch(width, cfg.editor, 'taps-editor-')), { page } = v, ROOT = '#queue [data-submission] .picture-edit';
  await page.addInitScript(WATCH); await page.goto(cfg.base + '/account/editor/'); await page.waitForSelector('#queue:not([hidden]) [data-submission]'); await page.waitForLoadState('networkidle');
  await v.step('an editor corrects the crop with taps and approves it', async () => {
    await page.locator('#queue').getByRole('button', { name: 'Edit picture' }).tap(); await page.locator(ROOT + ' [data-crop]').waitFor();
    await page.waitForFunction((root) => [...document.querySelectorAll(root + ' button')].some((b) => b.textContent === 'Use this picture' && !b.disabled), ROOT);
    const e = await editor(v, ROOT), before = await e.at(); expect(near(before[0], cfg.sent[0]) && near(before[1], cfg.sent[1]), 'the editor sees another picture: ' + before + ', not ' + cfg.sent);
    await e.tap('Zoom in', 9); expect(await e.zoom() === 2, 'an editor may zoom to 2: ' + await e.zoom()); await e.tap('Move right', 3); const after = await e.at(); expect(after[0] < before[0] - 5, 'Move right: ' + before + ' to ' + after);
    await v.shot('editor', ROOT); await checked(v, 'editor', ROOT); out.data.approved = after;
    await e.tap('Use this picture'); await page.locator('#queue').getByText('Edited. This is the picture that will be published.').waitFor();
    await page.locator('#queue').getByRole('button', { name: 'Approve and publish' }).tap(); await page.locator('#msg').filter({ hasText: 'Approved. The site was updated.' }).waitFor({ timeout: 20000 });
    const used = await page.evaluate(() => window.used); expect(!used.length, 'more than taps was used: ' + used);
  });
  await v.close();
}

run(async (browser) => { await { member, queue }[cfg.part](browser, cfg.width); });
