const assert = require('node:assert/strict');

const FENCES = () => {
  window.worked = performance.now();
  for (const name of ['fenceSync', 'getSyncParameter']) {
    const real = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function (...v) { worked = performance.now(); return real.apply(this, v); };
  }
};
const follow = async (page) => {
  let leaving = false;
  page.asked = new Set();
  page.on('request', (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) leaving = true;
    page.asked.add(r);
  });
  page.on('framenavigated', (f) => {
    if (leaving && f === page.mainFrame()) page.asked.clear();
    if (f === page.mainFrame()) leaving = false;
  });
  for (const n of ['requestfinished', 'requestfailed']) page.on(n, (r) => page.asked.delete(r));
  await page.addInitScript(FENCES);
};
const loaded = async (page) => {
  for (let i = 0, rest = 0; rest < 6; i++) {
    assert.ok(i < 400, 'the film never has all its pictures');
    await page.waitForTimeout(100);
    rest = !page.asked.size && await page.evaluate(() => performance.now() - worked > 400) ? rest + 1 : 0;
  }
};

module.exports = { follow, loaded };
