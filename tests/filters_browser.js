/* node tests/filters_browser.js <built site> <chrome>: the opportunities filters, what they leave behind, and the
   buttons on a team card. */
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
  const browser = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox'] });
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
    await page.reload();
    assert.deepStrictEqual(await values(), ['16', 'EG', 'science'], 'reload keeps the filters');
    await page.goto(base + '/about/');
    await page.goBack();
    await page.waitForFunction(() => document.getElementById('age').value === '16');
    assert.deepStrictEqual(await values(), ['16', 'EG', 'science'], 'Back keeps the filters');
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
    for (const width of [390, 1300]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base + '/team/');
      await page.waitForSelector('.profile-link');
      for (const s of ['[data-report]', '[data-show-email]']) await page.click(s, { trial: true, timeout: 5000 });
      await page.click('[data-report]');
      assert.strictEqual(await page.locator('.report-form textarea').count(), 1);
      assert.strictEqual(await page.locator('dialog[open]').count(), 0, 'pressing Report does not open the card');
      await page.click('.report-form [data-cancel]');
      await page.click('.profile-link', { position: { x: 20, y: 20 } });
      assert.strictEqual(await page.locator('dialog[open]').count(), 1, 'the rest of the card still opens it');
      await page.click('dialog[open] .member-links a', { trial: true, timeout: 5000 });
    }
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
