const { chromium } = require('playwright');
const crypto = require('crypto');
const path = require('path');

const cfg = JSON.parse(process.argv[2]);
const out = { problems: [], steps: [], axe: {}, posts: [], used: cfg.used };
const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const tag = 'en-' + cfg.width;
const READ = 'Read it, then verify';
const TICK = 'I opened this page today and it says what the listing says.';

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

async function shot(page, name, el) {
  if (el) await el.evaluate(e => { e.scrollIntoView({ block: 'start' }); const h = document.querySelector('header'); window.scrollBy(0, -((h ? h.offsetHeight : 0) + 16)); });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(cfg.shots, name + '-' + tag + '.png') });
}

async function step(name, fn) {
  try { await fn(); out.steps.push(tag + ' ' + name + ': ok'); }
  catch (e) { out.problems.push(tag + ' ' + name + ': ' + String(e).slice(0, 800)); }
}

function expect(cond, what) { if (!cond) throw new Error(what); }

async function context(browser) {
  const ctx = await browser.newContext({ viewport: { width: cfg.width, height: 900 }, deviceScaleFactor: 2, userAgent: CHROME, bypassCSP: true, locale: 'en-GB' });
  await ctx.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); });
  const page = await ctx.newPage();
  page.on('pageerror', e => out.problems.push(tag + ' pageerror: ' + e));
  page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) out.problems.push(tag + ' console: ' + m.text()); });
  page.on('request', r => { if (r.method() === 'POST') out.posts.push(new URL(r.url()).pathname); });
  page.on('response', r => {
    const p = new URL(r.url()).pathname;
    const expected = (r.status() === 401 && (p === '/api/account/me' || p === '/api/account/sign-in'))
      || (r.status() === 403 && p === '/api/editor/queue' && cfg.asMember);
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

const row = (page, box, id) => page.locator('#' + box + ' > .listing-row[data-listing="' + id + '"]');
const focusedText = page => page.evaluate(() => document.activeElement ? document.activeElement.textContent.trim() : '');
const postsTo = p => out.posts.filter(x => x === p).length;

(async () => {
  const browser = await chromium.launch();
  try {
    let [ctx, page] = await context(browser);
    await signIn(page, cfg.admin.id, cfg.admin.secret);
    await page.goto(cfg.base + '/account/editor/');
    await page.waitForSelector('#queue:not([hidden])', { timeout: 15000 });
    await page.waitForSelector('#listings > .listing-row', { timeout: 15000 });

    await step('every open waiting listing can be read and then verified, and the tick comes only after reading', async () => {
      const rows = page.locator('#listings > .listing-row');
      const n = await rows.count();
      expect(n >= 10, 'only ' + n + ' waiting listings shown');
      for (let i = 0; i < n; i++) {
        const r = rows.nth(i);
        const closed = await r.getAttribute('data-listing') === cfg.closed.id;
        expect(await r.getByRole('checkbox', { name: TICK }).count() === 0, 'row ' + i + ' has the tick before the listing is read');
        expect(await r.getByRole('button', { name: READ }).count() === (closed ? 0 : 1), 'row ' + i + (closed ? ' is closed and offers Verify' : ' cannot be read and verified'));
        expect(await r.getByRole('button', { name: 'Archive' }).count() === 1, 'row ' + i + ' has no Archive');
      }
      expect(await row(page, 'listings', cfg.yale.id).count() === 0, 'the archived listing shows as waiting');
      await shot(page, 'editor-queue-listings-waiting', page.locator('#listings-h'));
      await axe(page, 'editor-queue');
    });

    await step('Verify without the tick sends nothing', async () => {
      const r = row(page, 'listings', cfg.verify.id);
      const before = out.posts.length;
      await r.getByRole('button', { name: READ }).focus();
      await page.keyboard.press('Enter');
      await r.getByRole('checkbox', { name: TICK }).waitFor({ timeout: 10000 });
      expect(await r.locator('.read-first .evidence li').count() === cfg.verify.quotes, 'not every quote is shown before the tick');
      await shot(page, 'editor-queue-read-first', r);
      await axe(page, 'editor-queue-read-first');
      await r.getByRole('button', { name: 'Verify and publish' }).focus();
      await page.keyboard.press('Enter');
      await r.locator('[data-row-msg]').filter({ hasText: 'Tick the box first.' }).waitFor({ timeout: 5000 });
      expect(out.posts.length === before, 'a request was sent without the tick');
    });

    await step('a listing whose deadline passed is plainly closed', async () => {
      const r = row(page, 'listings', cfg.closed.id), t = await r.textContent();
      expect(t.includes('Closed') && t.includes('This listing is closed.'), 'the closed listing does not say so: ' + t);
      expect(await r.getByRole('button', { name: 'Archive', exact: true }).count() === 1, 'the closed listing cannot be archived');
      await shot(page, 'editor-queue-closed', r);
    });

    await step('tick and Verify and publish from the queue', async () => {
      const r = row(page, 'listings', cfg.verify.id);
      await r.getByRole('checkbox', { name: TICK }).focus();
      await page.keyboard.press('Space');
      expect(await r.getByRole('checkbox', { name: TICK }).isChecked(), 'the tick did not take');
      expect((await r.locator('.read-first [data-row-msg]').textContent()) === '', 'Tick the box first stayed after the tick');
      await shot(page, 'editor-queue-verify-ticked', r);
      await r.getByRole('button', { name: 'Verify and publish' }).focus();
      await page.keyboard.press('Enter');
      await page.locator('#listings-msg .notice').filter({ hasText: 'Published' }).waitFor({ timeout: 10000 });
      await page.waitForFunction(id => !document.querySelector('#listings > .listing-row[data-listing="' + id + '"]'), cfg.verify.id, { timeout: 10000 });
      expect(await page.evaluate(() => document.activeElement && document.activeElement.closest('#listings-msg') !== null), 'focus did not move to the message');
      expect(postsTo('/api/listings/' + cfg.verify.id + '/verify') === 1, 'Verify did not use the members\u2019 verify address once');
      await shot(page, 'editor-queue-verified', page.locator('#listings-h'));
      await axe(page, 'editor-queue-verified');
    });

    await step('Archive asks first and the confirmation names the listing', async () => {
      const r = row(page, 'listings', cfg.archive.id);
      const archive = r.getByRole('button', { name: 'Archive', exact: true });
      await archive.focus();
      await page.keyboard.press('Enter');
      const panel = r.locator('[data-confirm]');
      await panel.waitFor({ timeout: 5000 });
      expect((await panel.textContent()).includes(cfg.archive.title), 'the confirmation does not name the listing');
      const confirmName = 'Archive \u201c' + cfg.archive.title + '\u201d';
      expect(await panel.getByRole('button', { name: confirmName }).count() === 1, 'no confirm button naming the listing');
      expect(await page.evaluate(() => document.activeElement && document.activeElement.closest('[data-confirm]') !== null), 'focus did not move into the confirmation');
      expect(postsTo('/api/editor/listings/' + cfg.archive.id + '/archive') === 0, 'archived before the confirmation');
      await shot(page, 'editor-queue-archive-confirm', r);
      await axe(page, 'editor-queue-archive-confirm');
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached', timeout: 5000 });
      expect(await focusedText(page) === 'Archive', 'Escape did not return focus to Archive');
      await r.getByRole('button', { name: 'Keep it waiting' }).count().then(c => expect(c === 0, 'the confirmation stayed open'));
      await page.keyboard.press('Enter');
      await panel.waitFor({ timeout: 5000 });
      await panel.getByRole('button', { name: 'Keep it waiting' }).click();
      await panel.waitFor({ state: 'detached', timeout: 5000 });
      expect(postsTo('/api/editor/listings/' + cfg.archive.id + '/archive') === 0, 'Keep it waiting archived it');
      await archive.focus();
      await page.keyboard.press('Enter');
      await panel.waitFor({ timeout: 5000 });
      await panel.getByRole('button', { name: confirmName }).focus();
      await page.keyboard.press('Enter');
      await row(page, 'archived', cfg.archive.id).waitFor({ timeout: 10000 });
      expect(await row(page, 'listings', cfg.archive.id).count() === 0, 'still waiting after the archive');
      expect(postsTo('/api/editor/listings/' + cfg.archive.id + '/archive') === 1, 'archive was not sent once');
      await page.locator('#listings-msg .notice').filter({ hasText: cfg.archive.title }).waitFor({ timeout: 5000 });
    });

    await step('the listing archived on the live site shows with its earlier versions', async () => {
      const r = row(page, 'archived', cfg.yale.id);
      await r.waitFor({ timeout: 5000 });
      const versions = r.getByRole('button', { name: 'Earlier versions' });
      await versions.focus();
      await page.keyboard.press('Enter');
      await r.locator('[data-versions-list] .listing-row').first().waitFor({ timeout: 10000 });
      expect(await versions.getAttribute('aria-expanded') === 'true', 'Earlier versions does not say it is open');
      const first = await r.locator('[data-versions-list] .listing-row').first().textContent();
      expect(first.includes('Version 1') && first.includes(cfg.yale.title), 'the version does not show its number and title: ' + first);
      await shot(page, 'editor-queue-archived-versions', page.locator('#archived-h'));
      await axe(page, 'editor-queue-archived-versions');
    });

    await step('Bring back to waiting: waiting, not live', async () => {
      const r = row(page, 'archived', cfg.yale.id);
      await r.getByRole('button', { name: 'Bring back to waiting' }).focus();
      await page.keyboard.press('Enter');
      await row(page, 'listings', cfg.yale.id).waitFor({ timeout: 10000 });
      expect(await row(page, 'archived', cfg.yale.id).count() === 0, 'still under Archived listings');
      const back = row(page, 'listings', cfg.yale.id);
      expect(await back.getByRole('button', { name: READ }).count() === 1, 'the restored listing cannot be verified');
      expect((await back.textContent()).includes('brought back by an editor'), 'the restored listing does not say how it came back');
      await page.locator('#listings-msg .notice').filter({ hasText: 'goes live once a member verifies it' }).waitFor({ timeout: 5000 });
      await shot(page, 'editor-queue-restored', page.locator('#listings-h'));
      await shot(page, 'editor-queue-restored-row', back);
      await axe(page, 'editor-queue-restored');
    });
    await ctx.close();

    cfg.asMember = true;
    [ctx, page] = await context(browser);
    await signIn(page, cfg.member, null);
    await step('a member sees no listings and no versions in the editors\u2019 queue', async () => {
      await page.goto(cfg.base + '/account/editor/');
      await page.waitForFunction(() => /Only editors/.test(document.getElementById('state').textContent), null, { timeout: 15000 });
      expect(!(await page.isVisible('#queue')), 'the queue showed for a member');
      expect(await page.locator('#archived .listing-row, #listings .listing-row').count() === 0, 'listings showed for a member');
      await shot(page, 'editor-queue-as-member');
      await axe(page, 'editor-queue-as-member');
    });
    await ctx.close();
  } catch (e) {
    out.problems.push(tag + ' run: ' + e);
  } finally {
    await browser.close();
  }
  process.stdout.write(JSON.stringify(out));
})();
