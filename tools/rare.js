const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  for (const path of process.argv.slice(2)) {
    await p.goto('http://127.0.0.1:4806' + path); await p.waitForTimeout(700);
    console.log(path, JSON.stringify(await p.evaluate(() => {
      const range = (f) => f.unicodeRange.split(',').map((r) => { const m = /U\+([0-9A-F]+)(?:-([0-9A-F]+))?/i.exec(r); return [parseInt(m[1], 16), parseInt(m[2] || m[1], 16)]; });
      const faces = [...document.fonts].filter((f) => !/10FFFF/i.test(f.unicodeRange)).map((f) => ({ fam: f.family, r: range(f), s: f.status, n: f.unicodeRange.slice(0, 8) })), out = {};
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const el = w.currentNode.parentElement; if (!el.getClientRects().length) continue; const fam = getComputedStyle(el).fontFamily; for (const f of faces) if (fam.includes(f.fam)) for (const c of w.currentNode.data) { const k = c.codePointAt(0); if (f.r.some(([a, z]) => k >= a && k <= z)) (out[f.fam + ' ' + f.n + ' ' + f.s] ||= {})[c + ' ' + k.toString(16)] = (el.className || el.tagName) + ': ' + w.currentNode.data.trim().slice(0, 40); } }
      return out;
    }), null, 1).slice(0, 1800));
  }
  await b.close();
})();
