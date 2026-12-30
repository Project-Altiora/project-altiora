const { chromium } = require('playwright');
const crypto = require('crypto');

const cfg = JSON.parse(process.argv[2]);
const out = { problems: [], steps: [], axe: {} };
const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function totp(secret) {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret.replace(/=+$/, '').toUpperCase()) bits += alpha.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2)));
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = crypto.createHmac('sha1', key).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1000000)).padStart(6, '0');
}

async function axe(page, name) {
  await page.addScriptTag({ path: cfg.axe });
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  const v = r.violations.map(x => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, target: x.nodes.slice(0, 3).map(n => n.target.join(' ')) }));
  out.axe[name] = { violations: v, passes: r.passes.length, incomplete: r.incomplete.length };
  if (v.length && !name.includes('admin')) out.problems.push(name + ' axe: ' + JSON.stringify(v));
}

let lastWindow = cfg.editor.used;
async function freshWindow() {
  while (Math.floor(Date.now() / 30000) <= lastWindow) await new Promise(r => setTimeout(r, 500));
  lastWindow = Math.floor(Date.now() / 30000);
}

async function signIn(page, user, secret) {
  await page.goto(cfg.base + '/account/');
  await page.waitForSelector('#signin:not([hidden])', { timeout: 15000 });
  await page.fill('#a-username', user);
  await page.fill('#a-password', cfg.password);
  await page.click('#signin button[type=submit]');
  if (secret) {
    await page.waitForSelector('#code-field:not([hidden])', { timeout: 15000 });
    await freshWindow();
    await page.fill('#a-code', totp(secret));
    await page.click('#signin button[type=submit]');
  }
  await page.waitForSelector('#me:not([hidden])', { timeout: 15000 });
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const lang of [cfg.lang]) {
      const who = cfg.members[lang];
      for (const width of [cfg.width]) {
        const tag = lang + '-' + width;
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, userAgent: CHROME, bypassCSP: true, locale: lang === 'ar' ? 'ar' : 'en-GB' });
        await ctx.addInitScript(l => {
          Object.defineProperty(navigator, 'webdriver', { get: () => false });
          if (l === 'ar') document.addEventListener('DOMContentLoaded', () => { document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'; });
        }, lang);
        const page = await ctx.newPage();
        let late = false;
        page.on('pageerror', e => out.problems.push(tag + ' pageerror: ' + e));
        page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) out.problems.push(tag + ' console: ' + m.text()); });
        page.on('response', r => {
          const path = new URL(r.url()).pathname;
          const expected = (late && r.status() === 401 && path === '/api/account/stats') || (r.status() === 401 && (path === '/api/account/me' || path === '/api/account/sign-in')) || (r.status() === 422 && path.startsWith('/api/contact/'));
          if (r.status() >= 400 && !expected) out.problems.push(tag + ' ' + r.status() + ' ' + path);
        });

        await page.goto(cfg.base + '/team/');
        await page.locator('#' + who.id + ' .profile-link').press('Enter');
        const card = page.locator('dialog.profile');
        const ask = card.locator('[data-contact]');
        await ask.scrollIntoViewIfNeeded();
        await ask.focus();
        await page.keyboard.press('Enter');
        await card.locator('form.contact-form').waitFor({ timeout: 15000 });
        const focused = await page.evaluate(() => document.activeElement && document.activeElement.name);
        if (focused !== 'name') out.problems.push(tag + ': the contact form did not move focus to the name field (' + focused + ')');
        await page.keyboard.type(who.sender);
        await page.keyboard.press('Tab');
        await page.keyboard.type('synthetic.visitor@example.org');
        await page.keyboard.press('Tab');
        await page.keyboard.type(who.badMessage);
        await page.waitForTimeout(8500);
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await card.locator('form.contact-form .notice.bad:not([hidden])').waitFor({ timeout: 15000 });
        const err = await card.locator('[aria-invalid="true"]').count();
        if (err !== 1) out.problems.push(tag + ': a phone number in the message did not mark the message field');
        out.steps.push(tag + ': contact form opened and sent by keyboard; the phone number was refused: ' + (await card.locator('.field-error:not([hidden])').first().textContent()));
        await card.screenshot({ path: cfg.shots + '/contact-request-form-' + tag + '.png' });
        await axe(page, 'team-contact-form-' + tag);

        await signIn(page, who.id);
        await page.waitForFunction(() => { const u = document.getElementById('unread'); return u && !u.hidden; }, null, { timeout: 15000 });
        await page.waitForSelector('#numbers-box table', { timeout: 15000 });
        const badge = await page.textContent('#unread');
        out.steps.push(tag + ': account page shows the inbox with ' + badge + ' new, the numbers card and the contact settings');
        if (!(await page.isChecked('#contact-settings [name=requests]'))) out.problems.push(tag + ': the contact switch does not show that it is on');
        await page.locator('#numbers').screenshot({ path: cfg.shots + '/account-your-numbers-' + tag + '.png' });
        await page.locator('#contact-settings').screenshot({ path: cfg.shots + '/account-contact-settings-' + tag + '.png' });
        await page.locator('#inbox-link').scrollIntoViewIfNeeded();
        await page.screenshot({ path: cfg.shots + '/account-inbox-button-' + tag + '.png' });
        await axe(page, 'account-' + tag);

        await page.click('#inbox-link');
        await page.waitForSelector('#items .listing-row', { timeout: 15000 });
        await page.screenshot({ path: cfg.shots + '/inbox-' + tag + '.png', fullPage: true });
        await axe(page, 'inbox-' + tag);
        const show = page.locator('button', { hasText: 'Show their reply address' }).first();
        await show.focus();
        await page.keyboard.press('Enter');
        await page.waitForSelector('#items a[href^="mailto:"]', { timeout: 15000 });
        out.steps.push(tag + ': inbox reply address shown by keyboard: ' + (await page.textContent('#items a[href^="mailto:"]')));
        await page.goto(cfg.base + '/account/');
        await page.waitForSelector('#me:not([hidden])', { timeout: 15000 });
        await page.waitForTimeout(500);
        if (!(await page.isHidden('#unread'))) out.problems.push(tag + ': the unread count did not clear after opening the inbox');
        await page.click('#sign-out');
        await page.waitForSelector('#signin:not([hidden])', { timeout: 15000 });

        await signIn(page, cfg.editor.id, cfg.editor.secret);
        await page.goto(cfg.base + '/account/editor/');
        await page.waitForSelector('#contacts .listing-row', { timeout: 15000 });
        await page.locator('#contacts').scrollIntoViewIfNeeded();
        await page.screenshot({ path: cfg.shots + '/editor-contact-requests-' + tag + '.png', fullPage: true });
        await axe(page, 'editor-queue-' + tag);
        const held = [];
        let leaving = false;
        await page.route('**/api/account/stats', (r) => (leaving ? r.continue() : held.push(r)));
        await page.route('**/api/account/sign-out', async (r) => {
          leaving = true;
          const answer = await r.fetch();
          late = true;
          for (const h of held) await h.continue();
          await page.waitForTimeout(400);
          await r.fulfill({ response: answer });
        });
        await page.goto(cfg.base + '/account/');
        await page.waitForSelector('#me:not([hidden])', { timeout: 15000 });
        await page.waitForTimeout(300);
        await page.click('#sign-out');
        await page.waitForSelector('#signin:not([hidden])', { timeout: 15000 });
        if (!held.length) out.problems.push(tag + ': the numbers request was not held back');
        if (await page.locator('dialog.desk-dialog').count()) out.problems.push(tag + ': signing out asked to sign in again');
        late = false;

        await page.goto(cfg.base + '/admin/');
        await page.fill('#pw', cfg.admin);
        await page.locator('#login').getByRole('button', { name: 'Open', exact: true }).click();
        await page.waitForSelector('#stats table', { timeout: 15000 });
        await page.locator('#stats-box').screenshot({ path: cfg.shots + '/admin-statistics-dashboard-' + tag + '.png' });
        await axe(page, 'admin-dashboard-' + tag);
        out.steps.push(tag + ': editors\u2019 dashboard shows ' + (await page.locator('#stats table').count()) + ' tables');
        await ctx.close();
      }
    }
  } catch (e) {
    out.problems.push('stopped: ' + (e && e.stack || e));
  } finally {
    await browser.close();
    out.used = lastWindow;
    process.stdout.write(JSON.stringify(out));
  }
})();
