const { chromium } = require('playwright');
const { GL } = require('./cam.js');
const [,, base, people = ''] = process.argv;
const wait = (ms) => new Promise((go) => setTimeout(go, ms));
(async () => {
  const browser = await chromium.launch({ args: GL });
  const calm = { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1 };
  const said = (n, v) => console.log(n.padEnd(34), JSON.stringify(v));
  {
    const page = await (await browser.newContext(calm)).newPage(), found = {};
    for (const p of ['about/', 'team/', 'programmes/', 'opportunities/', 'start/', 'help/', 'contact/', 'fr/about/', 'ar/team/', 'programmes/cancer-education/', '404-nothing/']) {
      const r = await page.goto(base + p);
      const a = page.locator('.top .brand, .bar .brand').first();
      if (!(await a.count())) { found[p] = 'no logo (' + r.status() + ')'; continue; }
      found[p] = await a.evaluate((a) => a.href.replace(location.origin, ''));
    }
    await page.goto(base + 'about/');
    await page.locator('.brand').first().click();
    await page.waitForLoadState('load');
    await wait(700);
    found.lands = await page.evaluate(() => [location.pathname + location.hash, scrollY]);
    said('2 the logo on inner pages', found);
  }
  for (const [w, h] of [[1440, 900], [1920, 1080], [390, 844], [1024, 768]]) {
    const page = await (await browser.newContext({ ...calm, viewport: { width: w, height: h } })).newPage(), found = {};
    await page.goto(base, { waitUntil: 'networkidle' });
    for (const n of ['knowledge', 'opportunity', 'health']) {
      const shown = page.locator(`.nav a[data-scene="${n}"]`);
      if (await shown.isVisible()) await shown.click();
      else { await page.locator('.menu > summary').click(); await page.locator(`.menu-box a[data-scene="${n}"]`).click(); }
      await wait(500);
      found[n] = await page.evaluate((n) => Math.round(document.querySelector('.scene.' + n).getBoundingClientRect().top * 10) / 10, n);
    }
    said(`3 still, ${w} by ${h}: px short`, found);
  }
  {
    const found = {};
    for (const n of ['health', 'knowledge', 'opportunity']) for (let i = 0; i < 8; i++) {
      const context = await browser.newContext(calm), page = await context.newPage(), cdp = await context.newCDPSession(page);
      if (i) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40 * i, downloadThroughput: 4e5 / i, uploadThroughput: 1e5 });
      await page.goto(base + '#' + n, { waitUntil: 'load' });
      await wait(900);
      const at = await page.evaluate((n) => { const t = document.querySelector('.scene.' + n).getBoundingClientRect().top; const mid = document.elementFromPoint(700, 500).closest('section'); return [Math.round(t), mid && (mid.className || mid.id)]; }, n);
      (found[n] ||= []).push(at);
      if (i === 0) (found.header ||= {})[n] = await page.evaluate(() => [...document.querySelectorAll('.nav a')].filter((a) => a.classList.contains('here') || a.hasAttribute('aria-current')).map((a) => [a.textContent.trim(), a.className, a.getAttribute('aria-current'), getComputedStyle(a, '::after').opacity, a.querySelector('i') && getComputedStyle(a.querySelector('i')).opacity]));
      await context.close();
    }
    said('4 still, cold #link', { health: found.health, knowledge: found.knowledge, opportunity: found.opportunity });
    said('5 still, header after a #link', found.header);
  }
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await context.newPage(), cdp = await context.newCDPSession(page), found = {};
    const trap = async (q) => {
      const e = page.locator(q).first();
      if (!(await e.count())) return 'not there';
      await e.scrollIntoViewIfNeeded();
      await wait(400);
      const b = await e.boundingBox(), y0 = await page.evaluate(() => scrollY), in0 = await e.evaluate((e) => [e.scrollTop, e.scrollHeight - e.clientHeight]);
      await page.mouse.move(b.x + b.width / 2, Math.min(860, Math.max(140, b.y + b.height / 2)));
      for (let i = 0; i < 3; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: b.x + b.width / 2, y: Math.min(860, Math.max(140, b.y + b.height / 2)), deltaX: 0, deltaY: 60 }); await wait(60); }
      await wait(600);
      return { page: Math.round(await page.evaluate(() => scrollY) - y0), area: Math.round(await e.evaluate((e) => e.scrollTop) - in0[0]), room: in0[1] };
    };
    const where = people || base;
    for (const [p, q] of [['', '.roster'], ['opportunities/', '.filters'], ['start/', '.results'], ['start/', '.filters']]) { await page.goto(where + p, { waitUntil: 'load' }); await wait(500); found[p + q] = await trap(q); }
    said('6 own scroll areas (180 px turned)', found);
    const all = {};
    for (const p of ['', 'opportunities/', 'start/', 'team/', 'help/', 'about/', 'programmes/', 'volunteer/', 'contact/']) {
      const r = await page.goto(where + p, { waitUntil: 'load' });
      if (r.status() !== 200) continue;
      const list = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => { const s = getComputedStyle(e); return /auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1 && e.offsetHeight; }).map((e) => e.tagName.toLowerCase() + '.' + e.className));
      if (list.length) all[p || '/'] = list;
    }
    said('  every own scroll area', all);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
