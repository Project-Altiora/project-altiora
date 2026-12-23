const { cfg } = require('./browser_kit.js');

function look() {
  const root = document.documentElement, rtl = root.dir === 'rtl', W = root.clientWidth, found = [], texts = [];
  const ARABIC = /[\u0620-\u064a\u0671-\u06d3]/, PHONE = /(?<![\p{L}\p{N}_+])\+?\p{Nd}(?:[ ().-]*\p{Nd}){6,14}(?![\p{L}\p{N}_])/gu;
  const say = (what, n) => found.push(what + ': <' + n.parentElement.outerHTML.slice(1, 90) + ' ... "' + n.data.trim().slice(0, 50) + '"');
  const boxes = (n, a, b) => { const r = document.createRange(); r.setStart(n, a); r.setEnd(n, b); return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1); };
  const w = document.createTreeWalker(document.body, 4);
  while (w.nextNode()) {
    const n = w.currentNode, e = n.parentElement;
    if (!n.data.trim() || e.closest('script, style, template, option, svg, .sr-only, .skip, [data-over]') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const modal = document.querySelector('dialog[open]'); if (modal && !modal.contains(n)) continue;
    const css = getComputedStyle(e), at = boxes(n, 0, n.length); if (!at.length) continue;
    let scrolls = false, pinned = false;
    for (let a = e; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a), box = a.getBoundingClientRect();
      if (['fixed', 'sticky'].includes(s.position)) pinned = true;
      if (/hidden|clip/.test(s.overflowX + s.overflowY)) { if (at.some((r) => r.left < box.left - 2 || r.right > box.right + 2 || r.top + r.height * .25 < box.top || r.bottom - r.height * .25 > box.bottom)) say('is clipped', n); }
      else if (/auto|scroll/.test(s.overflowX + s.overflowY)) scrolls = true;
    }
    if (!scrolls && at.some((r) => r.left < -1 || r.right > W + 1)) say('leaves the page', n);
    if (ARABIC.test(n.data)) {
      const own = e.closest('[lang="ar"], [lang="und-Arab"]');
      if (!own || own === root) say('has no language of its own', n);
      else if (getComputedStyle(own).direction !== 'rtl' || !/isolate/.test(getComputedStyle(own).unicodeBidi) && getComputedStyle(own).display === 'inline') say('is not isolated', n);
      if (!['normal', '0px'].includes(css.letterSpacing)) say('is spaced', n);
      if (css.fontStyle !== 'normal') say('is slanted', n);
    }
    for (const m of n.data.matchAll(PHONE)) {
      const xs = [...m[0]].map((c, i) => ({ c, r: boxes(n, m.index + i, m.index + i + 1)[0] })).filter((x) => x.c.trim() && x.r);
      if (xs.some((x, i) => i && Math.abs(x.r.top - xs[i - 1].r.top) < 3 && x.r.left < xs[i - 1].r.left)) say('does not read left to right', n);
    }
    if (!pinned) at.forEach((r) => texts.push({ n, r }));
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
  for (const s of document.querySelectorAll('a svg, .arrow')) if (s.checkVisibility() && (getComputedStyle(s).scale === '-1 1') !== rtl) found.push('an arrow points the wrong way: ' + s.parentElement.textContent.trim().slice(0, 40));
  const over = root.scrollWidth - W, brand = document.querySelector('.top .brand').getBoundingClientRect();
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
    await page.click('#show-compare'); await page.waitForSelector('#compare-table td');
  },
};

module.exports = { look, all, USE };
