/* node tests/filters_browser.js <built site> <chrome>: the opportunities filters, what they leave behind, and the
   buttons beside a person on the Team page. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const [root, chrome] = process.argv.slice(2);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
(async () => {
  const asked = [];
  const server = http.createServer((q, r) => {
    asked.push(q.url);
    let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  }).listen(0, '127.0.0.1');
  await new Promise((ok) => server.once('listening', ok));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: chrome || undefined, args: ['--no-sandbox'] });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1300, height: 900 } })).newPage();
    const values = () => page.evaluate(() => [document.getElementById('age').value, document.getElementById('live').value, document.getElementById('q').value]);
    const stored = () => page.evaluate(() => Object.keys(localStorage));
    await page.goto(base + '/opportunities/');
    assert.deepStrictEqual(await stored(), [], 'nothing is stored by opening the page');
    await page.fill('#age', '16');
    await page.selectOption('#live', 'EG');
    await page.fill('#q', 'science');
    await page.waitForFunction(() => location.search.includes('q=science'));
    assert(!/age|live/.test(page.url()), page.url());
    assert(!/16|EG/.test(await page.evaluate(() => JSON.stringify(history.state))), 'age and country are not kept in the history either');
    await page.goto(base + '/about/');
    await page.goBack();
    await page.waitForFunction(() => document.getElementById('age').value === '16');
    assert.deepStrictEqual(await values(), ['16', 'EG', 'science'], 'Back keeps the filters');
    await page.reload();
    assert.strictEqual((await values())[2], 'science', 'reload keeps the search');
    await page.goto(base + '/opportunities/?live=EG&age=15');
    assert.deepStrictEqual((await values()).slice(0, 2), ['15', 'EG'], 'an old link still works');
    assert(!/age|live/.test(page.url()), 'and is cleaned: ' + page.url());
    assert(!asked.slice(0, -1).some((u) => /[?&](age|live)=/.test(u) && !u.includes('age=15')), asked.join(' '));
    await page.goto(base + '/opportunities/');
    await page.click('[data-save]');
    assert.deepStrictEqual(await stored(), ['altiora-saved']);
    await page.reload();
    assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('altiora-saved')).length), 1);
    await page.click('#forget');
    assert.deepStrictEqual(await stored(), []);
    await page.setViewportSize({ width: 1300, height: 640 });
    await page.goto(base + '/opportunities/');
    const panel = await page.evaluate(() => { const f = document.getElementById('filters'), b = f.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + 200, tall: b.height, own: f.scrollHeight - f.clientHeight }; });
    assert(panel.tall > 640, 'the panel is taller than the window here: ' + panel.tall);
    assert(panel.own <= 1, 'the filter panel has no scroll area of its own: ' + panel.own);
    await page.mouse.move(panel.x, panel.y);
    await page.mouse.wheel(0, 240);
    await page.waitForFunction(() => scrollY > 200, null, { timeout: 5000 });
    await page.evaluate(() => { document.getElementById('cards').style.minHeight = '4000px'; scrollTo(0, 1800); });
    await page.waitForFunction(() => { const b = document.getElementById('filters').getBoundingClientRect(); return Math.abs(b.bottom - (innerHeight - 16)) < 2; }, null, { timeout: 5000 });
    await page.evaluate(() => scrollBy(0, -100));
    await page.waitForFunction(() => { const b = document.getElementById('filters').getBoundingClientRect(); return Math.abs(b.bottom - (innerHeight + 84)) < 2; }, null, { timeout: 5000 });
    await page.evaluate(() => { scrollTo(0, 1800); document.querySelector('#filters #reset').focus(); });
    const first = await page.evaluate(() => { const all = [...document.querySelectorAll('#filters :is(input,select,button,a,summary)')].filter((e) => e.checkVisibility() && e.tabIndex >= 0); window.topmost = all[0]; return all.length; });
    assert(first > 8, 'the panel has ' + first + ' fields');
    for (let i = 0; i < 60 && !(await page.evaluate(() => document.activeElement === topmost)); i++) await page.keyboard.press('Shift+Tab');
    assert(await page.evaluate(() => { const b = topmost.getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect(); return document.activeElement === topmost && b.top >= bar.bottom && b.bottom <= innerHeight; }), 'the focused field at the top of a tall panel is in sight');
    for (const width of [390, 1300]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('about:blank');
      await page.goto(base + '/team/');
      await page.waitForSelector('.crew.orbit .view');
      await page.click('.view');
      await page.waitForFunction(() => !document.querySelector('.crew').classList.contains('orbit') && !document.getAnimations().some((a) => a.effect.getComputedTiming().endTime < 1e6));
      await page.click('[data-show-email]', { timeout: 5000 });
      assert.strictEqual(await page.locator('dialog[open]').count(), 0, 'pressing Show email does not open the profile');
      await page.click('.profile-link', { position: { x: 20, y: 20 } });
      await page.waitForSelector('dialog.profile[open].full');
      assert.strictEqual(await page.locator('dialog[open]').count(), 1, 'the rest of the row still opens it');
      await page.click('dialog[open] .member-links a', { trial: true, timeout: 5000 });
      await page.click('dialog[open] [data-show-email]', { trial: true, timeout: 5000 });
    }
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
