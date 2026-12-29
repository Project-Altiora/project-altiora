const { chromium } = require('playwright');
const [base, out, w = '390', h = '664'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), shots = [];
  const one = async (label, options, path, act, media) => {
    const c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: true, ...options }), p = await c.newPage();
    if (media) await p.emulateMedia(media);
    await p.goto(base + path); await p.waitForTimeout(700);
    if (act) await act(p);
    await p.waitForTimeout(700);
    shots.push([label, (await p.screenshot()).toString('base64')]);
    await c.close();
  };
  const open = (p) => p.locator('.menu>summary').click();
  await one('forced closed', { forcedColors: 'active' }, 'programmes/');
  await one('forced open', { forcedColors: 'active' }, 'programmes/', open);
  await one('forced dark film', { forcedColors: 'active', colorScheme: 'dark' }, '#opportunity');
  await one('contrast', { contrast: 'more' }, 'programmes/', open);
  await one('contrast film', { contrast: 'more' }, '#knowledge');
  await one('nojs open', { javaScriptEnabled: false }, 'programmes/', open);
  await one('print', {}, 'about/', null, { media: 'print' });
  await one('print home', {}, '', null, { media: 'print' });
  const page = await b.newPage({ viewport: { width: 4 * (+w * .75 + 8) + 8, height: 100 } });
  await page.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(4,${w * .75}px);gap:8px">` + shots.map(([l, s]) => `<div>${l}<img style="width:100%" src="data:image/png;base64,${s}"></div>`).join(''));
  await page.screenshot({ path: out, type: 'jpeg', quality: 82, fullPage: true });
  await b.close();
})();
