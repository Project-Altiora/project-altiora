const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const { all, borders, walk } = require('./page_checks.js');

const FLOATING = (page) => (page.viewportSize().width > 1020 ? '.bar' : '.dock') + ', .tray, .langs-bar[open] ul, .menu[open] .menu-box, .results, dialog[open]:not(.desk-dialog), .desk-dialog[open] > *';
const say = (what, list) => { for (const x of list) out.problems.push(what + ' ' + x); };
const clean = (html) => html.replace(/ data-stop="\d+"/, '').slice(0, 110);

const forced = () => {
  const probe = document.createElement('i'); probe.style.background = 'Canvas'; document.body.append(probe);
  const same = getComputedStyle(probe).backgroundColor === getComputedStyle(document.body).backgroundColor; probe.remove();
  return matchMedia('(forced-colors: active)').matches && same;
};

const DIFFERENT = `(async (a, b) => {
  const px = async (d) => { const pic = await createImageBitmap(await (await fetch('data:image/png;base64,' + d)).blob()), g = new OffscreenCanvas(pic.width, pic.height).getContext('2d'); g.drawImage(pic, 0, 0); return g.getImageData(0, 0, pic.width, pic.height).data; };
  const light = (p, i) => [.2126, .7152, .0722].reduce((s, w, j) => { const v = p[i + j] / 255; return s + w * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0);
  const p = await px(a), q = b ? await px(b) : null; let n = 0;
  for (let i = 0; i < p.length; i += 4) { const x = light(p, i), y = q ? light(q, i) : light(p, 0); if ((Math.max(x, y) + .05) / (Math.min(x, y) + .05) >= 3) n++; }
  return n;
})`;

async function picture(page, e, grow = 3) {
  await e.evaluate((x) => { x.scrollIntoView({ block: 'center' }); x.scrollIntoView({ block: 'center' }); });
  const r = await e.boundingBox(), size = page.viewportSize(), x = Math.max(0, r.x - grow), y = Math.max(0, r.y - grow);
  return (await page.screenshot({ clip: { x, y, width: Math.min(size.width, r.x + r.width + grow) - x, height: Math.min(size.height, r.y + r.height + grow) - y }, animations: 'disabled', caret: 'hide' })).toString('base64');
}

async function drawn(page) {
  const found = [], seen = new Set();
  const list = await page.$$('.logo, a[href], button, summary');
  for (const e of list) {
    const kind = await e.evaluate((x) => {
      const modal = document.querySelector('dialog[open]');
      if (!x.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || x.closest('.sr-only, .skip') || (modal && !modal.contains(x))) return '';
      const words = [...x.querySelectorAll('*')].filter((c) => c.closest('.sr-only')).reduce((t, c) => t.replace(c.textContent, ''), x.textContent).trim();
      return words || x.matches('.profile-link') ? '' : x.className + x.innerHTML.slice(0, 200);
    });
    if (!kind || seen.has(kind)) continue; seen.add(kind);
    if (await page.evaluate(`${DIFFERENT}(${JSON.stringify(await picture(page, e))})`) < 60) found.push('cannot be seen: ' + clean(await e.evaluate((x) => x.outerHTML)));
  }
  return found;
}

async function states(page) {
  const found = [];
  for (const e of await page.$$('a[aria-current], button[aria-pressed=true]')) {
    const what = await e.evaluate((x) => { const modal = document.querySelector('dialog[open]'); return !x.checkVisibility() || (modal && !modal.contains(x)) ? '' : x.hasAttribute('aria-current') ? 'aria-current' : 'aria-pressed'; });
    if (!what) continue;
    const on = await picture(page, e, 8), value = await e.evaluate((x, a) => { const v = x.getAttribute(a); x.removeAttribute(a); return v; }, what), off = await picture(page, e, 8);
    await e.evaluate((x, [a, v]) => x.setAttribute(a, v), [what, value]);
    if (what === 'aria-pressed' && /^(Saved|In compare)$/.test(await e.evaluate((x) => x.textContent))) continue;
    if (await page.evaluate(`${DIFFERENT}(${JSON.stringify(on)}, ${JSON.stringify(off)})`) < 40) found.push('looks the same with and without ' + what + ': ' + clean(await e.evaluate((x) => x.outerHTML)));
  }
  return found.concat(await page.evaluate(() => {
    const probe = document.createElement('i'); probe.style.color = 'GrayText'; document.body.append(probe); const grey = getComputedStyle(probe).color; probe.remove();
    return [...document.querySelectorAll('button:disabled')].filter((e) => e.checkVisibility()).flatMap((e) => { const s = getComputedStyle(e); return s.color === grey && s.opacity === '1' ? [] : ['is disabled but is drawn in ' + s.color + ' at ' + s.opacity + ': ' + e.outerHTML.slice(0, 90)]; });
  }));
}

function onPictures() {
  const found = [], modal = document.querySelector('dialog[open]'), solid = (e) => { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g); return m.length < 4 || +m[3] === 1; };
  for (const e of document.querySelectorAll('main h1, main h2, main h3, main p, main a, main button, main li, main small, main strong, main span, main svg, main label')) {
    if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('.sr-only, .avatar, .stamp') || (modal && !modal.contains(e))) continue;
    e.scrollIntoView({ block: 'nearest', behavior: 'instant' }); const r = e.getBoundingClientRect(), under = document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    for (const u of under) { if (u.matches('img, video')) { found.push('lies on a picture: ' + e.outerHTML.slice(0, 90)); break; } if (solid(u)) break; }
  }
  window.scrollTo(0, 0);
  return found;
}

const through = () => {
  const found = [], thin = (style) => /^rgba\(.*, 0?(\.\d+)?\)$/.test(style.backgroundColor), looked = [];
  for (const [which, pane] of [['.bar', '::before'], ['.dock', '::before'], ['.tray', '::before'], ['.langs-bar[open] ul'], ['.menu[open] .menu-box'], ['.profile'], ['#compare-box']]) {
    const e = document.querySelector(which), style = e && getComputedStyle(e, pane);
    if (!e || !e.checkVisibility() || style.display === 'none') continue;
    looked.push(which);
    if (thin(style)) found.push('lets the page show through: ' + e.outerHTML.slice(0, 90));
    if (pane && (['top', 'right', 'bottom', 'left'].some((side) => style[side] !== '0px') || style.content === 'none')) found.push('leaves part of itself without a ground: ' + e.outerHTML.slice(0, 90));
    if (e.querySelector('canvas')) found.push('is glass although the colours are forced: ' + e.outerHTML.slice(0, 90));
  }
  if (!looked.some((x) => x === '.bar' || x === '.dock') && !location.pathname.startsWith('/climb/')) found.push('has no header to look at');
  return found;
};

async function check(v, what) {
  const { page } = v;
  expect(await page.evaluate(forced), 'forced colours are not on');
  await v.axe(what); say(what, await drawn(page)); say(what, await borders(page)); say(what, await borders(page, FLOATING(page))); say(what, await states(page)); say(what, await page.evaluate(onPictures)); say(what, await page.evaluate(through));
  const w = await walk(page); out.data.stops += w.stops; say(what, w.found);
  expect(await page.evaluate(forced), 'forced colours went off on the way');
}

const LOOKS = [[390, 'dark'], [1440, 'light']].filter(([width]) => !cfg.width || cfg.width === width);
const PAINTED = () => { const was = CSSStyleDeclaration.prototype.getPropertyValue; CSSStyleDeclaration.prototype.getPropertyValue = function (name) { return was.call(this, name === '-webkit-text-fill-color' ? 'color' : name); }; };
async function open(browser, width, colorScheme, more) {
  const v = await visit(browser, { width, allowed: [[404, '/'], [503, '/api/']], ...more, options: { context: { forcedColors: 'active', colorScheme, reducedMotion: 'reduce' } } });
  await v.ctx.addInitScript(PAINTED); return v;
}

const USED = {
  '/start/': async (v) => { await v.page.fill('#ask-q', cfg.title); await v.page.waitForSelector('#ask-results .result'); },
  '/team/': async (v) => { await v.page.locator('.member .profile-link').first().press('Enter'); await v.page.waitForSelector('dialog[open]'); },
  '/opportunities/': async (v) => {
    const { page } = v, more = page.locator('.filters-toggle'); if (await more.isVisible()) await more.click();
    await page.locator('.opp [data-save]').first().click(); for (const which of ['first', 'last']) await page.locator('.opp [data-compare]')[which]().click();
    await page.waitForSelector('#tray:not([hidden])'); await check(v, '/opportunities/ with the tray ' + v.width); await v.shot('tray', '.opp:nth-of-type(2)');
    await page.click('#show-compare'); await page.waitForSelector('#compare-table td');
  },
};

const pages = (browser) => all(LOOKS.flatMap(([width, scheme]) => cfg.pages.map((at) => ({ width, scheme, at }))), async ({ width, scheme, at }) => {
  const v = await open(browser, width, scheme, { name: 'forced-' }), { page } = v, shoot = cfg.shoot[at];
  await v.step(at, async () => {
    await page.goto(cfg.base + at); await page.waitForLoadState('networkidle');
    await check(v, at + ' ' + width); if (shoot) await v.shot(shoot);
    if (USED[at]) { await USED[at](v); await page.waitForTimeout(300); await check(v, at + ' in use ' + width); await v.shot(shoot + '-used'); await page.keyboard.press('Escape'); }
    if (cfg.menu.includes(at) && await page.locator('.menu > summary').isVisible()) {
      await page.goto(cfg.base + at); await page.waitForLoadState('networkidle'); await page.locator('.menu > summary').click(); await page.waitForTimeout(150);
      say(at + ' menu ' + width, await borders(page, FLOATING(page))); say(at + ' menu ' + width, await states(page)); say(at + ' menu ' + width, await page.evaluate(through)); await v.shot('menu');
    }
    if (cfg.menu.includes(at)) {
      await page.goto(cfg.base + at); await page.waitForLoadState('networkidle');
      const wide = await page.locator('.langs-bar > summary').isVisible(); if (!wide) await page.locator('.menu > summary').click();
      await page.locator(wide ? '.langs-bar > summary' : '.langs-box > summary').click(); await page.waitForTimeout(150);
      say(at + ' languages ' + width, await borders(page, FLOATING(page))); say(at + ' languages ' + width, await states(page)); say(at + ' languages ' + width, await page.evaluate(through)); await v.shot('languages');
    }
  });
  await v.close();
});

const crop = (browser) => all([...LOOKS], async ([width, scheme]) => {
  const v = await open(browser, width, scheme, { name: 'forced-' }), { page } = v;
  await v.step('the picture editor', async () => {
    await page.goto(cfg.base + '/forms/member-profile/'); await page.waitForLoadState('networkidle');
    await page.evaluate(() => { for (let e = document.querySelector('.avatar-editor'); e; e = e.parentElement) e.hidden = false; });
    await page.setInputFiles('input[type=file]', cfg.photo); await page.waitForSelector('.crop', { state: 'visible' }); await page.waitForTimeout(300);
    const e = await page.$('.crop'), now = await picture(page, e, 0); await page.evaluate(() => { document.querySelector('.crop .ring').style.visibility = 'hidden'; });
    const edge = await page.evaluate(`${DIFFERENT}(${JSON.stringify(now)}, ${JSON.stringify(await picture(page, e, 0))})`); await page.evaluate(() => { document.querySelector('.crop .ring').style.visibility = ''; });
    expect(edge > 1000, 'the circle that will be kept cannot be seen: ' + edge + ' pixels'); await v.shot('crop', '.crop');
  });
  await v.close();
});

const signedIn = (browser) => all(LOOKS.flatMap(([width, scheme]) => cfg.desks.map((s) => ({ width, scheme, s }))), async ({ width, scheme, s }) => {
  const v = await open(browser, width, scheme, { session: cfg.sessions[s.who], name: 'forced-' + s.name + '-', allowed: [] }), { page } = v;
  page.setDefaultTimeout(15000);
  await v.step(s.name, async () => {
    await page.goto(cfg.base + s.at); await page.waitForSelector(s.ready); await page.waitForLoadState('networkidle');
    if (s.pick) await page.selectOption(s.pick[0], s.pick[1]);
    for (const press of s.press || []) { await page.locator(press).first().click(); await page.waitForTimeout(400); }
    await page.waitForLoadState('networkidle'); await page.evaluate(() => window.scrollTo(0, 0));
    await check(v, s.name + ' ' + width); await v.shot('desk', s.shot);
  });
  await v.close();
});

run(async (browser) => { out.data.stops = 0; if (cfg.desks) await signedIn(browser); else { await pages(browser); await crop(browser); } });
