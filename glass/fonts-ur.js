const { open } = require('../tools/three.js');
(async () => {
  const browser = await open('chromium'), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, bypassCSP: true, isMobile: true }), page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4803/ur/about/'); await page.waitForTimeout(600);
  const r = await page.evaluate(() => {
    const p = [...document.querySelectorAll('main p')].find((e) => e.textContent.trim().length > 80), cs = getComputedStyle(p), node = [...p.childNodes].find((n) => n.nodeType === 3), range = document.createRange(), g = document.createElement('canvas').getContext('2d');
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].map((r) => [r.left, r.top, r.width, r.height].map((v) => +v.toFixed(1)));
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.direction = cs.direction;
    const m = g.measureText(node.data.slice(0, 40));
    return { text: node.data.slice(0, 60), font: g.font, css: cs.fontFamily, letter: cs.letterSpacing, feature: cs.fontFeatureSettings, kern: cs.fontKerning, render: cs.textRendering, rects, m: [m.width, m.fontBoundingBoxAscent, m.fontBoundingBoxDescent] };
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
