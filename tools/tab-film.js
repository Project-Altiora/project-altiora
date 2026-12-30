const { open } = require('./three.js');
(async () => {
  const b = await open(process.argv[2] || 'chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: +(process.argv[3] || 1) })).newPage();
  await p.goto('http://127.0.0.1:4820/');
  await p.waitForFunction(() => window.altioraStage && altioraStage.ready && document.documentElement.dataset.at === 'hero', null, { timeout: 45000 });
  for (let i = 0; i < 26; i++) {
    await p.keyboard.press(i < 22 ? 'Tab' : 'Shift+Tab');
    const t = Date.now(); let said = '';
    for (let j = 0; j < 40; j++) {
      const s = await p.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(), o = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2), sc = e.closest('.scene'); return { t: +altioraStage.state.t.toFixed(3), what: (e.textContent || '').trim().slice(0, 24), at: document.documentElement.dataset.at, over: o && o.outerHTML.slice(0, 40), ok: !!o && (e.contains(o) || o.contains(e)), op: sc && sc.style.opacity, cls: sc && sc.className, y: scrollY }; });
      said = JSON.stringify(s);
      if (s.ok) break;
      await p.waitForTimeout(150);
    }
    console.log(i, Date.now() - t, said);
  }
  await b.close();
})();
