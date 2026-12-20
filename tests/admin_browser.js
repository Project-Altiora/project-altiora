const { chromium } = require('playwright');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const cfg = JSON.parse(process.argv[2]);
const out = { problems: [], steps: [], axe: {}, used: cfg.used };
const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const tag = cfg.lang + '-' + cfg.width;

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

async function freshWindow() {
  while (Math.floor(Date.now() / 30000) <= out.used) await new Promise(r => setTimeout(r, 500));
  out.used = Math.floor(Date.now() / 30000);
}

async function axe(page, name) {
  await page.addScriptTag({ path: cfg.axe });
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  const v = r.violations.map(x => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, target: x.nodes.slice(0, 3).map(n => n.target.join(' ')) }));
  out.axe[name + '-' + tag] = { violations: v, passes: r.passes.length, incomplete: r.incomplete.length };
  if (v.length) out.problems.push(name + '-' + tag + ' axe: ' + JSON.stringify(v));
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(cfg.shots, 'after-' + name + '-' + tag + '.png'), fullPage: true });
}

async function tabTo(page, test, what, max = 400) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(test)) return;
  }
  throw new Error(tag + ': keyboard never reached ' + what);
}
const byId = id => new Function('return document.activeElement && document.activeElement.id === ' + JSON.stringify(id));
const byName = n => new Function('return document.activeElement && document.activeElement.name === ' + JSON.stringify(n));
const byText = t => new Function('return document.activeElement && document.activeElement.textContent.trim() === ' + JSON.stringify(t));

async function context(browser) {
  const ctx = await browser.newContext({ viewport: { width: cfg.width, height: 900 }, deviceScaleFactor: 1, userAgent: CHROME, bypassCSP: true,
    locale: cfg.lang === 'ar' ? 'ar' : 'en-GB' });
  await ctx.addInitScript(l => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    if (l === 'ar') document.addEventListener('DOMContentLoaded', () => { document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'; });
  }, cfg.lang);
  const page = await ctx.newPage();
  page.on('pageerror', e => out.problems.push(tag + ' pageerror: ' + e));
  page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) out.problems.push(tag + ' console: ' + m.text()); });
  page.on('response', r => {
    const p = new URL(r.url()).pathname;
    const expected = (r.status() === 401 && (p === '/api/account/me' || p === '/api/account/sign-in')) || (r.status() === 422 && p.startsWith('/api/manage/input/'));
    if (r.status() >= 400 && !expected) out.problems.push(tag + ' ' + r.status() + ' ' + p);
  });
  return [ctx, page];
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

async function step(name, fn) {
  try { await fn(); out.steps.push(tag + ' ' + name + ': ok'); }
  catch (e) { out.problems.push(tag + ' ' + name + ': ' + String(e).slice(0, 600)); }
}

(async () => {
  const browser = await chromium.launch();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'altiora-input-'));
  const csvFile = path.join(tmp, 'opportunities.csv');
  fs.writeFileSync(csvFile, cfg.csv);
  try {
    let [ctx, page] = await context(browser);
    await signIn(page, cfg.admin.id, cfg.admin.secret);
    await step('account page shows the admin area link', async () => {
      await page.waitForSelector('#admin-link:not([hidden])', { timeout: 10000 });
      await shot(page, 'account');
      await axe(page, 'account');
    });

    await step('admin area loads every section', async () => {
      await page.goto(cfg.base + '/account/admin/');
      await page.waitForSelector('#area:not([hidden])', { timeout: 15000 });
      await page.waitForSelector('#roster tbody tr', { timeout: 15000 });
      await page.waitForSelector('#waiting .answer', { timeout: 15000 });
      await page.waitForSelector('#pending .listing-row', { timeout: 15000 });
      await page.waitForSelector('#stats-box h3', { timeout: 15000 });
      await page.waitForFunction(() => [...document.querySelectorAll('#waiting img.answer-pic')].some(i => i.complete && i.naturalWidth > 0), null, { timeout: 15000 });
      await shot(page, 'admin-area');
      await axe(page, 'admin-area');
    });

    await step('keyboard: add a member', async () => {
      await page.goto(cfg.base + '/account/admin/');
      await page.waitForSelector('#add-member:not([hidden])', { timeout: 15000 });
      await tabTo(page, byId('m-name'), 'the name field');
      await page.keyboard.type(cfg.newMember);
      await tabTo(page, byName('programme'), 'the first programme box', 5);
      await page.keyboard.press('Space');
      await tabTo(page, () => document.activeElement && document.activeElement.type === 'submit' && document.activeElement.closest('#add-member'), 'Add member');
      await page.keyboard.press('Enter');
      await page.waitForSelector('#new-link:not([hidden]) input', { timeout: 15000 });
      const link = await page.inputValue('#new-link input');
      if (!/\/account\/setup\/#t=[A-Za-z0-9_-]{30,}$/.test(link)) throw new Error('no setup link shown: ' + link);
      const focused = await page.evaluate(() => document.activeElement && document.activeElement.closest('#new-link') !== null);
      if (!focused) throw new Error('focus did not move to the new link');
      await page.waitForFunction(n => [...document.querySelectorAll('#roster th[scope=row]')].some(t => t.textContent === n), cfg.newMember, { timeout: 15000 });
      await shot(page, 'admin-member-added');
      await axe(page, 'admin-member-added');
    });

    await step('programmes editor', async () => {
      const row = page.locator('#roster tbody tr').filter({ hasText: cfg.newMember });
      await row.getByRole('button', { name: 'Programmes' }).focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector('#prog-form:not([hidden])');
      await page.keyboard.press('Tab');
      await shot(page, 'admin-programmes');
      await axe(page, 'admin-programmes');
      await page.click('#prog-cancel');
    });

    await step('picture editor on a waiting answer', async () => {
      const ans = page.locator('#waiting .answer').first();
      await ans.getByRole('button', { name: 'Edit picture' }).click();
      await page.waitForSelector('#waiting .picture-edit [data-crop]', { timeout: 15000 });
      await page.waitForFunction(() => { const b = [...document.querySelectorAll('#waiting .picture-edit button')].find(x => x.textContent === 'Use this picture'); return b && !b.disabled; }, null, { timeout: 15000 });
      await page.focus('#waiting .picture-edit [data-crop]');
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('+');
      await shot(page, 'admin-picture-editor');
      await axe(page, 'admin-picture-editor');
      await page.locator('#waiting .picture-edit').getByRole('button', { name: 'Cancel' }).click();
    });

    await step('keyboard: Input with an uploaded file', async () => {
      await page.goto(cfg.base + '/account/admin/#input');
      await page.waitForSelector('#input:not([hidden])', { timeout: 15000 });
      await page.focus('#input-h').catch(() => {});
      await page.evaluate(() => { document.getElementById('input-form').scrollIntoView(); document.querySelector('#input-form [name=kind]:checked').focus(); });
      const chooser = page.waitForEvent('filechooser', { timeout: 15000 });
      await tabTo(page, byId('i-file'), 'the file field', 10);
      await page.keyboard.press('Space');
      await (await chooser).setFiles(csvFile);
      await tabTo(page, byText('Read the file'), 'Read the file', 10);
      await page.keyboard.press('Enter');
      await page.waitForSelector('#input-preview:not([hidden]) .listing-row', { timeout: 20000 });
      const n = await page.locator('#input-preview .has-problems').count();
      if (n < 1) throw new Error('the bad row was not shown with its problems');
      await shot(page, 'admin-input-preview');
      await axe(page, 'admin-input-preview');
      await tabTo(page, () => document.activeElement && /^Import/.test(document.activeElement.textContent), 'Import', 400);
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => { const n = document.querySelector('#input-preview .notice.ok'); return n && /listings saved/.test(n.textContent); }, null, { timeout: 20000 });
      await shot(page, 'admin-input-done');
    });

    await step('keyboard: Input with a Google link', async () => {
      await page.goto(cfg.base + '/account/admin/#input');
      await page.waitForSelector('#google-field:not([hidden])', { timeout: 15000 });
      await page.evaluate(() => { document.querySelector('#input-form [name=kind][value=opportunities]').focus(); });
      await page.keyboard.press('ArrowDown');
      const kind = await page.evaluate(() => document.querySelector('#input-form [name=kind]:checked').value);
      if (kind !== 'members') throw new Error('the arrow key did not choose Members');
      await tabTo(page, byId('i-google'), 'the Google link field', 10);
      await page.keyboard.type(cfg.google);
      await tabTo(page, byText('Read the file'), 'Read the file', 10);
      await page.keyboard.press('Enter');
      await page.waitForSelector('#input-preview:not([hidden]) .listing-row', { timeout: 20000 });
      await shot(page, 'admin-input-google');
      await axe(page, 'admin-input-google');
      await tabTo(page, () => document.activeElement && /^Import/.test(document.activeElement.textContent), 'Import', 400);
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => { const n = document.querySelector('#input-preview .notice.ok'); return n && /wait for an admin/.test(n.textContent); }, null, { timeout: 20000 });
    });

    await step('editors queue links to the admin area', async () => {
      await page.goto(cfg.base + '/account/editor/');
      await page.waitForSelector('#queue:not([hidden])', { timeout: 15000 });
      await shot(page, 'editor-queue');
      await axe(page, 'editor-queue');
    });

    await step('keyboard: add an opportunity from its address', async () => {
      await page.goto(cfg.base + '/account/listings/');
      await page.waitForSelector('#lists:not([hidden])', { timeout: 15000 });
      await shot(page, 'listings-needs-you');
      await axe(page, 'listings-needs-you');
      await tabTo(page, byId('s-address'), 'the address field');
      await page.keyboard.type(cfg.address);
      await page.keyboard.press('Enter');
      await page.waitForSelector('#listing:not([hidden])', { timeout: 15000 });
      const fill = async (name, text) => { await tabTo(page, byName(name), name, 200); await page.keyboard.type(text); };
      await fill('ev0.fact', 'deadline');
      await fill('ev0.quote', cfg.quote);
      await page.waitForFunction(() => /Saved at/.test(document.getElementById('autosave').textContent), null, { timeout: 15000 });
      await page.evaluate(() => document.getElementById('listing-title').focus());
      await fill('title', cfg.listingTitle);
      await fill('summary', 'A synthetic listing written only for the browser test.');
      await tabTo(page, byName('type'), 'type', 10);
      await page.keyboard.press('ArrowDown');
      await fill('provider.name', 'Synthetic Provider');
      await tabTo(page, byName('deadline_kind'), 'deadline', 40);
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction(() => /Saved at/.test(document.getElementById('autosave').textContent), null, { timeout: 15000 });
      await page.waitForFunction(() => [...document.querySelectorAll('[data-status-for]')].every(s => s.textContent === '(complete)'), null, { timeout: 15000 });
      await shot(page, 'listings-draft-sections');
      await axe(page, 'listings-draft-sections');
      await tabTo(page, byId('send'), 'Send the listing', 200);
      await page.keyboard.press('Enter');
      await page.waitForSelector('#done:not([hidden])', { timeout: 15000 });
      const t = await page.textContent('#done');
      if (!/goes live once a member verifies it/.test(t)) throw new Error('unexpected result: ' + t);
    });
    await ctx.close();

    [ctx, page] = await context(browser);
    await signIn(page, cfg.member, null);
    await step('a member sees no admin actions', async () => {
      await page.goto(cfg.base + '/account/admin/');
      await page.waitForFunction(() => /Only editors and admins/.test(document.getElementById('state').textContent), null, { timeout: 15000 });
      if (await page.isVisible('#area')) throw new Error('the admin area showed for a member');
      await shot(page, 'admin-as-member');
      await axe(page, 'admin-as-member');
    });
    await step('the review page sends people to the admin area', async () => {
      const r = await page.goto(cfg.base + '/admin/');
      if (!r.url().endsWith('/account/admin/')) throw new Error('not redirected: ' + r.url());
    });
    await ctx.close();
  } catch (e) {
    out.problems.push(tag + ' run: ' + e);
  } finally {
    await browser.close();
  }
  process.stdout.write(JSON.stringify(out));
})();
