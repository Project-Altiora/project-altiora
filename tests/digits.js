const crypto = require('crypto');
const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const put = (text, form) => String(text).replace(/[0-9]/g, (c) => cfg.forms[form][+c]);
const key = (form) => form.toLowerCase().replace('0-9', 'plain');

async function type(page, text) {
  const cdp = await page.context().newCDPSession(page);
  for (const ch of text) {
    const n = Object.values(cfg.forms).map((d) => d.indexOf(ch)).find((i) => i > -1);
    const what = { key: ch, code: n === undefined ? 'Slash' : 'Digit' + n, windowsVirtualKeyCode: n === undefined ? 191 : 48 + n };
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, unmodifiedText: ch, ...what });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...what });
  }
  await cdp.detach();
}

const shown = (page) => page.$$eval('#cards .opp', (cs) => cs.filter((c) => !c.hidden).map((c) => c.dataset.id));

async function finder(browser, width) {
  const v = await visit(browser, { width }), { page } = v;
  const say = (what, form, value) => { (out.data[what + '-' + width] = out.data[what + '-' + width] || {})[form] = value; };
  for (const form of Object.keys(cfg.forms)) {
    await v.step('the finder reads ' + form, async () => {
      await page.goto(cfg.base + '/opportunities/');
      await page.waitForFunction(() => document.getElementById('count').textContent);
      say('everything', form, await shown(page));
      if (width < 700) await page.click('#filters-toggle');
      await page.focus('#age'); await type(page, put('16', form));
      expect(await page.inputValue('#age') === put('16', form), 'the box dropped what was typed: ' + await page.inputValue('#age'));
      await page.waitForFunction(() => [...document.querySelectorAll('#cards .opp:not([hidden]) [data-why]')].some((w) => w.textContent.includes('age 16')));
      say('age', form, await shown(page));
      say('why', form, await page.$$eval('#cards .opp:not([hidden]) [data-why]', (ws) => ws.map((w) => w.textContent)));
      if (form === 'Arabic') { await v.fits('finder-age'); await v.axe('finder-age'); await v.shot('finder-age', '#filters'); }
      await page.fill('#age', '');
      await page.fill('#q', put('CS50', form));
      await page.waitForFunction(() => /^1 of /.test(document.getElementById('count').textContent));
      say('search', form, await shown(page));
      await page.goto(cfg.base + '/opportunities/?age=' + encodeURIComponent(put('16', form)));
      await page.waitForFunction(() => document.getElementById('count').textContent.includes(' of '));
      say('address', form, [await page.inputValue('#age'), await shown(page)]);
    });
  }
  await v.close();
}

function totp(secret) {
  const bits = [...secret.replace(/=+$/, '')].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const raw = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2))), at = Buffer.alloc(8);
  at.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = crypto.createHmac('sha1', raw).update(at).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}

async function forms(browser, width) {
  const v = await visit(browser, { width, session: cfg.session, allowed: [[401, '/api/account/']] }), { page } = v;
  out.data.typed = {}; out.data.edited = {};
  const signIn = await visit(browser, { width, name: 'sign-in-', allowed: [[401, '/api/account']] });
  await signIn.step('signing in with a username and code in Arabic digits', async () => {
    const p = signIn.page;
    await p.goto(cfg.base + '/account/');
    await p.waitForSelector('#signin:not([hidden])');
    await p.fill('#signin [name=username]', put(cfg.username, 'Arabic')); await p.fill('#signin [name=password]', cfg.password);
    await p.click('#signin button[type=submit]');
    await p.waitForSelector('#code-field:not([hidden])');
    await p.focus('#signin [name=code]'); await type(p, put(totp(cfg.secret), 'Arabic'));
    await signIn.shot('sign-in-arabic-code'); await signIn.axe('sign-in-arabic-code');
    await p.click('#signin button[type=submit]');
    await p.waitForSelector('#signin', { state: 'hidden' });
  });
  await signIn.close();
  for (const form of Object.keys(cfg.forms)) {
    await v.step('a new listing typed in ' + form, async () => {
      await page.goto(cfg.base + '/account/listings/');
      await page.waitForSelector('#lists:not([hidden])');
      await page.fill('#s-address', 'https://example.org/synthetic'); await page.click('#start button[type=submit]');
      await page.waitForSelector('#listing:not([hidden])');
      const at = (n) => page.locator('[name="' + n + '"]');
      await at('title').fill('Synthetic, typed');
      await at('audience.age_min').focus(); await type(page, put('14', form));
      await at('audience.age_max').focus(); await type(page, put('18', form));
      await at('deadline_kind').selectOption('date');
      await at('deadline.tz').fill('UTC');
      if (form === '0-9') { await at('deadline.date').fill('2031-01-31'); await at('deadline.time').fill('09:30'); }
      else {
        await at('deadline.date').focus(); await type(page, put('3', form));
        expect((await page.textContent('[data-field="deadline.date"]')).includes('Type it like this: 31/01/2027 (day, month, year).'), 'no hint for the date: ' + await page.textContent('[data-field="deadline.date"]'));
        if (form === 'Arabic') { await v.shot('typed-date', '[data-field="deadline.date"]'); await v.axe('typed-date'); await v.fits('typed-date'); }
        await type(page, put('1/01/2031', form));
        expect(await at('deadline.date').getAttribute('type') === 'date', 'the date box did not come back');
        expect(await page.evaluate(() => document.activeElement.name) === 'deadline.date', 'the date box lost its place');
        await at('deadline.time').focus(); await type(page, put('0930', form));
        expect(await at('deadline.time').getAttribute('type') === 'time', 'the time box did not come back');
      }
      const saved = page.waitForRequest((r) => r.method() === 'POST' && /\/api\/drafts/.test(r.url()) && (r.postData() || '').includes('2031'), { timeout: 15000 });
      await at('summary').fill('Synthetic.');
      const rec = JSON.parse((await saved).postData()).record;
      out.data.typed[form] = { age_min: rec.audience.age_min, age_max: rec.audience.age_max, deadline: rec.dates.deadline };
    });
    await v.step('a listing corrected in ' + form, async () => {
      await page.goto('about:blank'); await page.goto(cfg.base + '/account/listings/edit/#edit-' + key(form) + '-' + width);
      await page.waitForSelector('#desk:not([hidden]) #view .detail');
      const open = async (part) => { await page.click(`[data-edit="${part}"]`); const p = page.locator(`[data-panel="${part}"]`); await p.waitFor(); return p; };
      const shut = async (p) => { await p.getByRole('button', { name: 'Done' }).click(); await p.waitFor({ state: 'detached' }); };
      let p = await open('audience');
      await p.getByLabel('Youngest age').fill(put('15', form)); await p.getByLabel('Oldest age').fill(put('21', form)); await shut(p);
      p = await open('costs.participation');
      await p.getByLabel('Amount').fill(form === '0-9' ? '1250.5' : put('1250\u066B5', form)); await shut(p);
      p = await open('starts');
      if (form === '0-9') await p.getByLabel('Starts').fill('2031-09-01'); else { await p.getByLabel('Starts').focus(); await type(page, put('20310901', form)); }
      await shut(p);
      p = await open('deadline');
      await p.getByLabel('Deadline', { exact: true }).selectOption('date');
      if (form === '0-9') { await p.getByLabel('Deadline date').fill('2031-02-28'); await p.getByLabel('Time', { exact: true }).fill('18:00'); }
      else { await p.getByLabel('Deadline date').focus(); await type(page, put('28022031', form)); await p.getByLabel('Time', { exact: true }).focus(); await type(page, put('18:00', form)); }
      await p.getByLabel('Time zone the provider states').fill('UTC'); await shut(p);
      const sent = page.waitForRequest((r) => r.method() === 'POST' && /\/api\/listings\/edit-/.test(r.url()) && !/preview/.test(r.url()));
      await page.click('#save');
      const rec = JSON.parse((await sent).postData()).record;
      out.data.edited[form] = { age_min: rec.audience.age_min, age_max: rec.audience.age_max, amount: rec.costs.participation.amount, starts: rec.dates.starts, deadline: rec.dates.deadline };
    });
  }
  await v.step('leaving a date box with nothing typed keeps the date that was there', async () => {
    await page.goto(cfg.base + '/account/admin/');
    await page.waitForSelector('#audit:not([hidden])');
    await page.fill('#log-from', '2031-01-31');
    await page.focus('#log-from'); await type(page, '١');
    await page.keyboard.press('Backspace'); await page.keyboard.press('Tab');
    expect(await page.inputValue('#log-from') === '2031-01-31' && await page.getAttribute('#log-from', 'type') === 'date', 'the date was lost: ' + await page.inputValue('#log-from'));
  });
  await v.close();
}

run(async (browser) => {
  if (cfg.part === 'finder') { for (const width of [390, 1440]) await finder(browser, width); }
  else await forms(browser, cfg.width);
});
