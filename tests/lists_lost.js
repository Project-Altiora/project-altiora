const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const OPEN = /\/api\/(account\/me|manage\/site)$/;

run(async (browser) => {
  out.data.pressed = [];
  const open = async (at, axe) => {
    const v = await visit(browser, { width: 1440, session: cfg.session }), { page } = v, sent = [];
    page.on('dialog', (d) => d.accept());
    await page.route('**/api/**', (r) => {
      sent.push(r.request().url());
      return (OPEN.test(r.request().url()) ? r.continue() : r.abort()).catch(() => null);
    });
    await page.goto(cfg.base + at); await page.waitForLoadState('networkidle');
    if (axe) await v.axe(at);
    const names = await page.evaluate(() => [...document.querySelectorAll('main button')].filter((b) => b.checkVisibility() && !b.disabled).map((b, i) => { b.dataset.n = i; return b.getAttribute('aria-label') || b.textContent.trim(); }));
    return { ...v, sent, names };
  };
  const press = async (at, n) => {
    const { page, sent, names, close } = await open(at), says = () => page.evaluate(() => document.querySelector('main').innerText + !!document.querySelector('dialog[open]'));
    const before = await says(); sent.length = 0;
    await page.locator(`main button[data-n="${n}"]`).evaluate((b) => b.click());
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(150);
    expect(sent.length || before !== await says(), `${at}: "${names[n]}" does nothing and says nothing while the lists are missing`);
    out.data.pressed.push(at + ' ' + names[n]);
    await close();
  };
  for (const at of cfg.pages) {
    const { names, close } = await open(at, true); await close();
    for (let i = 0; i < names.length; i += 4) await Promise.all(names.slice(i, i + 4).map((_, k) => press(at, i + k)));
  }
});
