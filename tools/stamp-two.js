const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), shots = [];
  for (const path of ['', 'ar/']) {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
    await p.goto('http://127.0.0.1:4820/' + path + '#opportunity'); await p.keyboard.press('Shift');
    await p.waitForFunction(() => window.altioraStage && altioraStage.ready);
    const go = async (x) => { await p.evaluate((x) => altioraStage.seek(x), x); await p.waitForTimeout(500); await p.evaluate((x) => altioraStage.seek(x), x); await p.waitForTimeout(900); };
    await go(4);
    const box = await p.evaluate(() => { const b = document.querySelector('.stamp').getBoundingClientRect(); return { x: b.left - 60, y: b.top - 10, width: b.width + 90, height: b.height + 24 }; });
    shots.push((await p.screenshot({ clip: box })).toString('base64'));
    await p.evaluate(async () => { const i = document.querySelector('.stamp img'); i.loading = 'eager'; await i.decode(); document.querySelector('.stamp canvas').remove(); i.style.setProperty('visibility', 'visible', 'important'); });
    await p.waitForTimeout(300); shots.push((await p.screenshot({ clip: box })).toString('base64'));
  }
  const s = await b.newPage({ viewport: { width: 1200, height: 700 } });
  await s.setContent('<body style="margin:0;background:#556;display:flex;flex-wrap:wrap;gap:8px">' + shots.map((x) => `<img src="data:image/png;base64,${x}" style="width:580px">`).join(''));
  await s.waitForTimeout(400); await s.screenshot({ path: process.argv[2], fullPage: true }); await b.close();
})();
