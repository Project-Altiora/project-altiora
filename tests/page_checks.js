const { cfg } = require('./browser_kit.js');

function look() {
  const root = document.documentElement, rtl = root.dir === 'rtl', W = root.clientWidth, found = [], texts = [], home = /^(ar|ur)$/.test(root.lang);
  const ARABIC = /[\u0620-\u064a\u0671-\u06d3]/, PHONE = /(?<![\p{L}\p{N}_+])\+?\p{Nd}(?:[ ().-]*\p{Nd}){6,14}(?![\p{L}\p{N}_])/gu;
  const say = (what, n) => found.push(what + ': <' + n.parentElement.outerHTML.slice(1, 90) + ' ... "' + n.data.trim().slice(0, 50) + '"');
  const boxes = (n, a, b) => { const r = document.createRange(); r.setStart(n, a); r.setEnd(n, b); return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1); };
  const w = document.createTreeWalker(document.body, 4);
  while (w.nextNode()) {
    const n = w.currentNode, e = n.parentElement;
    if (!n.data.trim() || e.closest('script, style, template, option, svg, .sr-only, .skip, [data-over]') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const modal = document.querySelector('dialog[open]'); if (modal && !modal.contains(n)) continue;
    const css = getComputedStyle(e), at = boxes(n, 0, n.length); if (!at.length) continue;
    let scrolls = false, pinned = false; const inside = [];
    for (let a = e; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a), box = a.getBoundingClientRect();
      if (['fixed', 'sticky'].includes(s.position)) pinned = true;
      if (/hidden|clip/.test(s.overflowX + s.overflowY)) { if (at.some((r) => r.left < box.left - 2 || r.right > box.right + 2 || r.top + r.height * .25 < box.top || r.bottom - r.height * .25 > box.bottom)) say('is clipped', n); }
      else if (/auto|scroll/.test(s.overflowX + s.overflowY)) { scrolls = true; inside.push(box); }
    }
    if (!scrolls && at.some((r) => r.left < -1 || r.right > W + 1)) say('leaves the page', n);
    if (ARABIC.test(n.data)) {
      const own = e.closest('[lang="ar"], [lang="ur"], [lang="und-Arab"]');
      const alone = own && own.textContent.trim() === n.data.trim() && !/\s/.test(n.data.trim()) && getComputedStyle(own).display !== 'inline';
      if (alone || (home && own && own.lang === root.lang)) ;
      else if (!own || own === root) say('has no language of its own', n);
      else if (getComputedStyle(own).direction !== 'rtl' || !/isolate/.test(getComputedStyle(own).unicodeBidi) && getComputedStyle(own).display === 'inline') say('is not isolated', n);
      if (!['normal', '0px'].includes(css.letterSpacing)) say('is spaced', n);
      if (css.fontStyle !== 'normal') say('is slanted', n);
    }
    for (const m of n.data.matchAll(PHONE)) {
      const xs = [...m[0]].map((c, i) => ({ c, r: boxes(n, m.index + i, m.index + i + 1)[0] })).filter((x) => x.c.trim() && x.r);
      if (xs.some((x, i) => i && Math.abs(x.r.top - xs[i - 1].r.top) < 3 && x.r.left < xs[i - 1].r.left)) say('does not read left to right', n);
    }
    if (!pinned) at.filter((r) => inside.every((b) => r.bottom > b.top + 3 && r.top < b.bottom - 3)).forEach((r) => texts.push({ n, r }));
  }
  for (const e of document.querySelectorAll('.profile-link')) {
    const s = getComputedStyle(e, '::after'), b = e.getBoundingClientRect(), wide = parseFloat(s.width), left = rtl ? b.left + parseFloat(s.left) : b.right - parseFloat(s.right) - wide, mid = (b.top + b.bottom) / 2;
    const hit = texts.find(({ r }) => Math.min(r.right, left + wide) - Math.max(r.left, left) > 1 && r.top < mid + 8 && r.bottom > mid - 8);
    if (hit) say('is under the arrow of its row', hit.n);
  }
  texts.forEach((a, i) => { for (const b of texts.slice(i + 1)) {
    if (a.n === b.n) continue;
    const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (x > 3 && y > .45 * Math.min(a.r.height, b.r.height)) say('lies over "' + b.n.data.trim().slice(0, 40) + '"', a.n);
  } });
  for (const s of document.querySelectorAll('a:not(.onward) svg, .arrow')) if (s.checkVisibility() && (getComputedStyle(s).scale === '-1 1' || new DOMMatrix(getComputedStyle(s).transform).a < 0) === (rtl === !!s.closest('[rel=prev]'))) found.push('an arrow points the wrong way: ' + s.parentElement.textContent.trim().slice(0, 40));
  const over = root.scrollWidth - W, brand = document.querySelector('header .brand').getBoundingClientRect();
  if (over > 0) found.push('scrolls sideways by ' + over + 'px');
  if (((brand.left + brand.right) / 2 > W / 2) !== rtl) found.push('the logo is on the wrong side');
  return [...new Set(found)];
}

async function all(jobs, work) {
  await Promise.all(Array.from({ length: 4 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await work(j); }));
}

const USE = {
  '/team/': async (page) => { await page.locator('.member', { hasText: cfg.name }).locator('.profile-link').click(); await page.waitForSelector('dialog[open]'); },
  '/start/': async (page) => { await page.fill('#ask-q', cfg.title); await page.waitForSelector('#ask-results .result'); },
  '/opportunities/': async (page) => {
    await page.locator('.opp', { hasText: cfg.title }).locator('[data-compare]').click(); await page.locator('.opp [data-compare]').last().click();
    if (await page.locator('#tray-open').isVisible()) await page.click('#tray-open');
    await page.click('#show-compare'); await page.waitForSelector('#compare-table td');
  },
};

function sizes() {
  const found = [], inline = [], modal = document.querySelector('dialog[open]');
  for (const e of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [tabindex="0"]')) {
    if (!e.getClientRects().length || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('.sr-only, .skip') || (modal && !modal.contains(e))) continue;
    const r = e.getBoundingClientRect(), what = `${Math.round(r.width * 10) / 10} by ${Math.round(r.height * 10) / 10}: ${e.outerHTML.slice(0, 110)} "${e.innerText.trim().slice(0, 40)}"`;
    if (r.width >= 24 && r.height >= 24) continue;
    let block = e.parentElement; while (getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
    if (e.matches('a') && getComputedStyle(e).display === 'inline' && block.innerText.replace(e.innerText, '').trim()) inline.push(what); else found.push('is smaller than 24 by 24, ' + what);
  }
  return { found, inline };
}

async function borders(page, which = 'input:not([type=hidden], [type=file]), select, textarea') {
  const seen = new Set(), found = [], fields = await page.$$(which);
  const place = (field) => field.evaluate((e) => {
    const modal = document.querySelector('dialog[open]');
    if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('.sr-only') || (modal && !modal.contains(e))) return null;
    const box = e.matches('input, select, textarea') && getComputedStyle(e).borderTopStyle === 'none' && !['checkbox', 'radio'].includes(e.type) ? e.closest('form') || e.parentElement : e; box.scrollIntoView({ block: 'center' });
    const r = box.getBoundingClientRect(), over = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (!(box.matches('.glass') ? box.parentElement : box).contains(over)) return null;
    const sides = [r.y > 4, r.bottom < innerHeight - 4, r.x > 4, r.right < document.documentElement.clientWidth - 4];
    return { sides, x: r.x, y: r.y, width: r.width, height: r.height, kind: [e.type, box.className, r.height, getComputedStyle(box.parentElement).backgroundColor, (box.closest('section, form, div[class]') || box).className].join(), what: e.outerHTML.slice(0, 100) };
  });
  const measure = async (at) => {
    const clip = { x: Math.max(0, at.x - 6), y: Math.max(0, at.y - 6), width: at.width + 12, height: at.height + 12 }, shot = (await page.screenshot({ clip })).toString('base64');
    return page.evaluate(async ([data, f]) => {
      const pic = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob()), g = new OffscreenCanvas(pic.width, pic.height).getContext('2d', { willReadFrequently: true }), k = devicePixelRatio;
      g.drawImage(pic, 0, 0);
      const at = (x, y) => [...g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data].slice(0, 3).map((v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
      const ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      const side = (x, y, dx, dy) => { let best = 0; const out = at(x - 3 * dx, y - 3 * dy); for (let i = -1; i <= 3; i += .5) best = Math.max(best, ratio(at(x + i * dx, y + i * dy), out)); return best; };
      const along = (go) => [.38, .5, .62].map(go).sort((a, b) => a - b)[1], x = (k) => f.x + f.w * k, y = (k) => f.y + f.h * k;
      return Math.min(...[(k) => side(x(k), f.y, 0, 1), (k) => side(x(k), f.y + f.h, 0, -1), (k) => side(f.x, y(k), 1, 0), (k) => side(f.x + f.w, y(k), -1, 0)].filter((s, i) => f.sides[i]).map(along));
    }, [shot, { x: at.x - clip.x, y: at.y - clip.y, w: at.width, h: at.height, sides: at.sides }]);
  };
  for (const field of fields) {
    const at = await place(field);
    if (!at || seen.has(at.kind)) continue; seen.add(at.kind);
    let worst = await measure(at);
    for (let photo = 2; worst < 3 && photo <= 4; photo++) {
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      worst = await measure(await place(field) || at);
    }
    if (worst < 3) found.push('has a border of ' + worst.toFixed(2) + ' to 1: ' + at.what);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  return found;
}

const ROLES = ['link', 'button', 'checkbox', 'radio', 'combobox', 'textbox', 'searchbox', 'spinbutton', 'DisclosureTriangle'];
async function names(page) {
  const cdp = await page.context().newCDPSession(page), { nodes } = await cdp.send('Accessibility.getFullAXTree'), seen = {}, found = [];
  await cdp.detach();
  const up = Object.fromEntries(nodes.map((n) => [n.nodeId, n])), inDate = (n) => { for (let a = up[n.parentId]; a; a = up[a.parentId]) if (a.role && /^(Date|DateTime|InputTime)$/.test(a.role.value)) return true; return false; };
  for (const n of nodes) {
    const role = n.role && n.role.value; if (n.ignored || !ROLES.includes(role) || inDate(n)) continue;
    const name = ((n.name && n.name.value) || '').trim(), url = ((n.properties || []).find((p) => p.name === 'url') || { value: {} }).value.value || '', about = (n.description && n.description.value) || '';
    if (!name) { found.push('has no name: a ' + role + ' ' + url); continue; }
    const key = role + ' "' + name + '"' + (about ? ', ' + about : ''); (seen[key] = seen[key] || []).push(url.replace(/#.*/, ''));
  }
  for (const id of await page.evaluate(() => [...document.querySelectorAll('input[type=password]')].filter((e) => !e.parentElement.querySelector('button')).map((e) => e.id))) found.push('has no button that shows the password: ' + id);
  for (const k in seen) if (seen[k].length > 1 && (!seen[k][0] || new Set(seen[k]).size > 1)) found.push('is there ' + seen[k].length + ' times with nothing to tell them apart: ' + k);
  return found;
}

const SAME = `(async ([a, b]) => {
  const px = async (d) => { const pic = await createImageBitmap(await (await fetch('data:image/png;base64,' + d)).blob()), g = new OffscreenCanvas(pic.width, pic.height).getContext('2d'); g.drawImage(pic, 0, 0); return g.getImageData(0, 0, pic.width, pic.height).data; };
  const light = (p, i) => [.2126, .7152, .0722].reduce((s, w, j) => { const v = p[i + j] / 255; return s + w * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0);
  const [p, q] = [await px(a), await px(b)]; let n = 0;
  for (let i = 0; i < p.length; i += 4) { if (p[i] === q[i] && p[i + 1] === q[i + 1] && p[i + 2] === q[i + 2]) continue; const x = light(p, i), y = light(q, i); if ((Math.max(x, y) + .05) / (Math.min(x, y) + .05) >= 3) n++; }
  return n;
})`;
async function ring(page) {
  const box = await page.evaluate(() => {
    const e = document.activeElement, label = e.classList.contains('sr-only') && document.querySelector(`label[for="${e.id}"]`), r = (label || e).getBoundingClientRect(), grow = 12, x = Math.max(0, r.x - grow), y = Math.max(0, r.y - grow);
    return { x, y, width: Math.min(innerWidth, r.right + grow) - x, height: Math.min(innerHeight, r.bottom + grow) - y, round: 2 * (r.width + r.height) };
  });
  if (box.width < 4 || box.height < 4) return true;
  const clip = { x: box.x, y: box.y, width: box.width, height: box.height }, shot = async () => (await page.screenshot({ clip, animations: 'disabled', caret: 'hide' })).toString('base64');
  const on = await shot(); await page.evaluate(() => {
    window.held = document.activeElement; held.blur(); if (document.activeElement !== held) return;
    window.aside = document.createElement('i'); aside.tabIndex = -1; aside.style.cssText = 'position:absolute;outline:none'; held.after(aside); aside.focus({ preventScroll: true });
  });
  const off = await shot(); await page.evaluate(() => { held.focus({ preventScroll: true }); if (window.aside) aside.remove(); });
  const k = await page.evaluate(() => devicePixelRatio), changed = await page.evaluate(SAME + '(' + JSON.stringify([on, off]) + ')');
  return changed >= .5 * Math.min(box.round, 2 * (box.width + box.height)) * k * k * .9;
}

function reach() {
  const found = [], root = document.documentElement;
  for (const e of document.querySelectorAll('a[href], button:not(:disabled), input:not([type=hidden]), select, textarea, summary')) {
    if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('.sr-only, .skip, header, dialog')) continue;
    for (const [from, way] of [[0, 'down'], [root.scrollHeight, 'up']]) {
      window.scrollTo(0, from); e.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      const r = e.getBoundingClientRect(); let clear = false;
      for (let i = 0; i < 25 && !clear; i++) {
        const x = r.left + r.width * (.1 + .2 * (i % 5)), y = r.top + r.height * (.1 + .2 * Math.floor(i / 5)), over = document.elementFromPoint(x, y);
        clear = !!over && (e.contains(over) || over.contains(e));
      }
      if (!clear) found.push('is covered when the page scrolls ' + way + ' to it: ' + e.outerHTML.slice(0, 100));
    }
  }
  window.scrollTo(0, 0);
  return found;
}

function traps() {
  return [...document.querySelectorAll('body *')].filter((e) => {
    const s = getComputedStyle(e);
    return /auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1 && e.clientHeight > 0 && s.position !== 'fixed' && !e.closest('dialog, header, textarea, select, [popover]');
  }).map((e) => 'has a scroll area of its own, which catches the wheel: ' + e.outerHTML.slice(0, 100));
}

function tall() {
  return [...document.querySelectorAll('button, .btn, summary, header a, .menu-box a, input[type=submit]')]
    .filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest('.sr-only, .skip') && e.getBoundingClientRect().height < 43.9)
    .map((e) => 'is under 44 pixels tall: ' + e.outerHTML.slice(0, 100) + ' "' + e.innerText.trim().slice(0, 40) + '"');
}

const rest = (page) => page.evaluate(() => new Promise((done) => {
  let was = scrollY, still = 0; const until = performance.now() + 9000, words = document.activeElement.closest('.words, .onward');
  const step = () => { still = scrollY === was && (!words || +words.style.opacity === 1) ? still + 1 : 0; was = scrollY; if (still > 8 || performance.now() > until) done(); else requestAnimationFrame(step); };
  requestAnimationFrame(step);
}));

const RINGS = {};
async function walk(page) {
  const found = new Set(), kinds = RINGS[page.viewportSize().width] = RINGS[page.viewportSize().width] || new Set(), film = await page.evaluate(() => document.documentElement.classList.contains('film')); let stops = 0;
  const at = () => page.evaluate(() => {
    const e = document.activeElement; if (!e || e === document.body || e === document.documentElement) return null;
    const label = e.classList.contains('sr-only') && document.querySelector(`label[for="${e.id}"]`), target = label || e, r = target.getBoundingClientRect(), H = innerHeight, W = document.documentElement.clientWidth;
    let clear = 0, hit = '';
    for (let i = 0; i < 25; i++) {
      const x = r.left + r.width * (.1 + .2 * (i % 5)), y = r.top + r.height * (.1 + .2 * Math.floor(i / 5));
      if (x < 0 || y < 0 || x > W || y > H) continue;
      const over = document.elementFromPoint(x, y); if (over && (target.contains(over) || over.contains(target))) clear++; else if (over) hit = over.outerHTML.slice(0, 80);
    }
    const s = getComputedStyle(target), near = target.parentElement, under = []; for (let a = near; a; a = a.parentElement) { const c = getComputedStyle(a); if (c.backgroundImage !== 'none' || c.backgroundColor !== 'rgba(0, 0, 0, 0)') { under.push(a.tagName + a.className + c.backgroundColor); break; } }
    const kind = [e.tagName, e.className, e.type, s.outlineColor, s.outlineWidth, near.className, near.parentElement && near.parentElement.className, under].join('|');
    e.dataset.stop = e.dataset.stop || String(document.querySelectorAll('[data-stop]').length + 1);
    return { id: e.dataset.stop, clear, kind, hit, what: e.outerHTML.replace(/ data-stop="\d+"/, '').slice(0, 110) };
  });
  for (const key of ['Tab', 'Shift+Tab']) {
    let last = null, first = null, same = 0;
    for (let i = 0; i < 400; i++) {
      await page.keyboard.press(key); if (film) await rest(page); const s = await at();
      if (!s) { if (i > 0) break; continue; }
      if (first === s.id && i > 1) break; first = first || s.id;
      same = s.id === last ? same + 1 : 0; if (same > 9) break; if (!same) stops++; last = s.id;
      if (!s.clear) found.add('is covered when it gets the focus with ' + key + ': ' + s.what + (s.hit ? ' by ' + s.hit : ''));
      else if (!film && !kinds.has(s.kind)) { kinds.add(s.kind); if (!(await ring(page))) found.add('does not show clearly that it has the focus: ' + s.what); }
    }
  }
  return { found: [...found], stops };
}

const SPACED = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';

module.exports = { look, all, sizes, borders, names, reach, ring, tall, traps, walk, USE, SPACED };
