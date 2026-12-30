const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const SIZES = [[320, 640], [360, 800], [390, 844], [600, 900], [768, 1024], [1021, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440]];

function thin([most, alone]) {
  document.addEventListener('readystatechange', () => {
    if (document.readyState !== 'interactive') return;
    const all = [...document.querySelectorAll('.member')], groups = [...document.querySelectorAll('.group')];
    all.slice(most).forEach((m) => m.remove());
    if (alone && groups.length > 1) groups[1].querySelector('.team').append(...all.slice(1, most));
    for (const g of groups) if (!g.querySelector('.member')) g.remove();
  });
}

function seated() {
  const crew = document.querySelector('.crew'), dome = crew.querySelector('.dome').getBoundingClientRect(), globe = crew.querySelector('.globe').getBoundingClientRect(), W = document.documentElement.clientWidth, found = [], things = [];
  if (!crew.classList.contains('orbit')) return ['is not shown as an orbit'];
  const box = (e, what, more = {}) => { const b = e.getBoundingClientRect(); things.push({ what, x1: b.left, y1: b.top, x2: b.right, y2: b.bottom, ...more }); };
  let low = 0;
  [...crew.querySelectorAll('.group')].forEach((g, i) => {
    const title = g.querySelector('h2'), range = document.createRange();
    range.selectNodeContents(title);
    box(range, 'title ' + title.textContent);
    const far = [...g.querySelectorAll('.member')].map((m) => {
      const face = m.querySelector('.avatar').getBoundingClientRect(), name = m.querySelector('h3').textContent;
      box(m.querySelector('.avatar'), 'face of ' + name, { round: true });
      for (const e of m.querySelectorAll('h3, li')) { range.selectNodeContents(e); if (range.getClientRects().length) box(range, 'words "' + e.textContent + '"', { of: name }); }
      return Math.hypot((face.left + face.right) / 2 - W / 2, (face.top + face.bottom) / 2 - dome.top);
    });
    if (Math.min(...far) < low - 1) found.push('group ' + i + ' begins nearer to the Earth than the group before it');
    low = Math.max(low, Math.min(...far));
    if (Math.max(...far) - Math.min(...far) > 1 && far.length < 3 && W > 760) found.push('group ' + i + ' does not stand on one ring: ' + far.map(Math.round));
  });
  for (const t of things) {
    if (t.x1 < 0 || t.x2 > W) found.push(t.what + ' leaves the window: ' + [t.x1, t.x2].map(Math.round));
    if (t.y2 > dome.bottom) found.push(t.what + ' leaves the page part');
    if (t.y1 < dome.top) found.push(t.what + ' stands above the horizon');
    const dx = Math.max(t.x1 - W / 2, W / 2 - t.x2, 0), dy = Math.max(t.y1 - dome.top, 0);
    if (Math.hypot(dx, dy) < globe.height / 2) found.push(t.what + ' lies over the Earth');
  }
  things.forEach((a, i) => { for (const b of things.slice(i + 1)) {
    if (a.round && b.round) { const r = (a.x2 - a.x1) / 2; if (Math.hypot(a.x1 - b.x1, a.y1 - b.y1) < 2 * r + 4) found.push(a.what + ' touches ' + b.what); } else if (Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) > .5 && Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) > (a.of && a.of === b.of ? 3 : .5)) found.push(a.what + ' lies over ' + b.what);
  } });
  const path = crew.querySelector('.lanes path'), spots = things.map((t) => (t.round ? { ...t, x1: t.x1 + 9, x2: t.x2 - 9, y1: t.y1 + 9, y2: t.y2 - 9 } : t));
  for (const [, x, y] of path.getAttribute('d').matchAll(/([\d.-]+) ([\d.-]+)/g)) {
    const px = +x + dome.left, py = +y + dome.top, hit = spots.find((t) => px > t.x1 && px < t.x2 && py > t.y1 && py < t.y2);
    if (hit) { found.push('a line crosses ' + hit.what); break; }
  }
  if (document.documentElement.scrollWidth > W) found.push('the page scrolls sideways');
  return found.slice(0, 6);
}

run(async (browser) => {
  out.axe.none = {};
  for (const code of cfg.languages) for (const [most, alone] of cfg.teams) {
    const v = await visit(browser, { width: 1440, name: `${code || 'en/'}${most}${alone ? ' in one group' : ''} at `, options: { context: { reducedMotion: 'reduce', deviceScaleFactor: 1 } } }), { page } = v;
    await page.addInitScript(thin, [most, alone]);
    await page.goto(cfg.base + '/' + code + 'team/'); await page.waitForSelector('.crew.set'); await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const n = await page.locator('.member').count();
      if (n !== most) out.problems.push(`${code}${most}: ${n} people are there`);
      for (const x of await page.evaluate(seated)) out.problems.push(`${code || 'en/'} ${most}${alone ? ' in one group' : ''} at ${width}: ${x}`);
    }
    out.steps.push(`${code}${most}`);
    await v.close();
  }
});
