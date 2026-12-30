const three = require('./three.js');
(async () => {
  for (const name of (process.argv[2] || 'chromium').split(',')) {
    const b = await three.open(name), c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage();
    await p.addInitScript(() => { const real = Element.prototype.scrollIntoView, to = window.scrollTo, by = window.scrollBy, foc = HTMLElement.prototype.focus; window.log = []; const t = () => Math.round(performance.now());
      Element.prototype.scrollIntoView = function (o) { log.push([t(), 'into', this.id || this.className, JSON.stringify(o), Math.round(scrollY)]); return real.call(this, o); };
      window.scrollTo = function (...a) { log.push([t(), 'to', JSON.stringify(a), Math.round(scrollY)]); return to.apply(this, a); }; window.scrollBy = function (...a) { log.push([t(), 'by', JSON.stringify(a), Math.round(scrollY)]); return by.apply(this, a); };
      HTMLElement.prototype.focus = function (o) { log.push([t(), 'focus', this.id || this.className, JSON.stringify(o)]); return foc.call(this, o); };
      addEventListener('scroll', () => log.push([t(), 'scroll', Math.round(scrollY)])); addEventListener('focusin', (e) => log.push([t(), 'focusin', e.target.id || e.target.tagName])); addEventListener('submit', () => log.push([t(), 'submit'])); });
    await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + '/opportunities/'); await p.waitForTimeout(700);
    await p.fill('#q', 'science'); await p.waitForTimeout(1200); await p.evaluate(() => { log.length = 0; });
    const top = async () => { await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300); await p.evaluate(() => { log.length = 0; }); };
    const show = async (what) => { const l = await p.evaluate(() => log.splice(0)); const short = []; for (const x of l) { const last = short[short.length - 1]; if (x[1] === 'scroll' && last && last[1] === 'scroll') last[3] = '…' + x[2] + ' @' + x[0]; else short.push(x); } console.log(name, what, short.map((x) => x.join(' ')).join(' | '), '=>', await p.evaluate(() => location.search + location.hash + ' ' + scrollY)); };
    await top(); await p.locator('#echo').click(); await p.waitForTimeout(1500); await show('link');
    await top(); await p.locator('#echo').click(); await p.waitForTimeout(1500); await show('link again');
    await top(); await p.focus('#q'); await p.waitForTimeout(150); await p.keyboard.press('Enter'); await p.waitForTimeout(1500); await show('Enter');
    await top(); await p.focus('#q'); await p.waitForTimeout(150); await p.keyboard.press('Enter'); await p.waitForTimeout(1500); await show('Enter again');
    await p.locator('.filters-toggle').click(); await p.waitForTimeout(900);
    await top(); await p.locator('#echo').click(); await p.waitForTimeout(1500); await show('open: link');
    await top(); await p.focus('#q'); await p.waitForTimeout(150); await p.keyboard.press('Enter'); await p.waitForTimeout(1500); await show('open: Enter');
    await b.close();
  }
  process.exit();
})();
