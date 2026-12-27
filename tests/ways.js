const { cfg, expect } = require('./browser_kit');

const watch = () => {
  window.seen = {};
  addEventListener('pagereveal', (e) => {
    const main = document.getElementById('main'), many = () => (main ? main.getElementsByTagName('*').length : 0), first = many();
    window.seen = { kept: seen.kept, shown: performance.now(), moves: !!e.viewTransition, whole: () => first > 0 && many() <= first };
    if (!e.viewTransition) return;
    e.viewTransition.ready.then(() => Object.assign(seen, { began: performance.now(), kind: document.documentElement.dataset.passage }), () => {});
    e.viewTransition.finished.then(() => (seen.ended = performance.now()), () => {});
  });
  addEventListener('pageshow', (e) => (seen.kept = e.persisted));
  new MutationObserver(() => {
    const b = document.querySelector('.gauge b');
    if (b) (seen.said = seen.said || []).push(b.textContent);
  }).observe(document, { subtree: true, childList: true, characterData: true });
};
const left = () => ({
  things: document.querySelectorAll('.bank,.gauge,.ajar,.passage-frame').length,
  named: [...document.querySelectorAll('[style]')].filter((e) => e.style.viewTransitionName).length,
  set: (document.documentElement.getAttribute('style') || '').trim(),
  stored: localStorage.length + sessionStorage.length + document.cookie.length,
});

function ways(v) {
  const { page } = v;
  const at = (path, gone = path) => page.waitForFunction(([p]) => location.pathname === p && window.seen && seen.shown && (!seen.moves || seen.ended), [path], { timeout: 6000 }).catch(() => { throw new Error('never arrived at ' + gone); });
  const seen = () => page.evaluate(() => ({ ...window.seen, whole: window.seen.whole() }));
  return {
    at, seen,
    async go(path) {
      await page.goto(cfg.base + path);
      await page.waitForLoadState('networkidle');
      await page.mouse.move(6 + Math.random() * 5, 300);
      await page.waitForTimeout(250);
    },
    async press(selector, n = 0) {
      const l = page.locator(selector).nth(n);
      await l.scrollIntoViewIfNeeded();
      const b = await l.boundingBox();
      await page.mouse.move(b.x + Math.min(b.width / 2, 120), b.y + b.height / 2);
      await page.waitForTimeout(260);
      await page.mouse.down();
      await page.mouse.up();
    },
    async clean(what, kind, limit = 620) {
      const s = await seen();
      if (kind) expect(s.kind === kind, `${what}: moved ${s.kind}, not ${kind}`);
      if (s.moves) expect(s.ended - s.began < limit, `${what}: took ${Math.round(s.ended - s.began)} ms`);
      await page.waitForFunction(() => !document.querySelector('.gauge'), null, { timeout: 3000 }).catch(() => { throw new Error(what + ': the altimeter stays'); });
      const l = await page.evaluate(left);
      expect(!l.things && !l.named && !l.set && !l.stored, `${what}: left behind ${JSON.stringify(l)}`);
    },
    back: () => page.evaluate(() => history.back()),
    forward: () => page.evaluate(() => history.forward()),
    header: async (route) => {
      if (v.width > 1020) return page.locator(`.nav a[href$="${route}"]`).first();
      await page.locator('.menu>summary').click();
      await page.waitForTimeout(500);
      return page.locator(`.menu-box a[href$="${route}"]`).first();
    },
  };
}

module.exports = { watch, left, ways };
