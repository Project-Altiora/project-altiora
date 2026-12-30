const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const root = process.argv[2], base = process.argv[3], pages = [];
  const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (!/^(assets|climb|zh|hi|es|fr|bn|pt|id|ur|ru)$/.test(f)) walk(p); } else if (f === 'index.html') pages.push('/' + path.relative(root, d).replace(/\\/g, '/') + '/'); } };
  walk(root);
  const few = [...new Map(pages.map((p) => [p.replace(/opportunities\/.+/, (m) => 'opportunities/x' + (Math.random() * 6 | 0)), p])).values()].map((p) => p.replace('//', '/')), b = await chromium.launch(), left = new Map(), seen = new Set();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  for (const at of few) {
    await p.goto(base + at).catch(() => {}); await p.waitForTimeout(120);
    const all = await p.evaluate(() => [...document.styleSheets].flatMap((s) => { const out = [], name = (s.href || 'inline').split('/').pop().split('.')[0]; const go = (rules) => { for (const r of rules) { if (r.selectorText) for (const one of r.selectorText.split(/,(?![^(]*\))/)) out.push([name, one.trim(), !!(() => { try { return document.querySelector(one.replace(/::[\w-]+(\([^)]*\))?/g, '').replace(/:(hover|focus-visible|focus-within|focus|active|checked|disabled|placeholder-shown|indeterminate|link|visited|target|open|popover-open|modal)\b/g, '').replace(/:not\(\)/g, '').replace(/([>+~ ])$/, '$1*').trim() || '*'); } catch (e) { return true; } })(), r.cssText.length]); if (r.cssRules && !r.selectorText) go(r.cssRules); } }; try { go(s.cssRules); } catch (e) {} return out; }));
    for (const [name, sel, hit, size] of all) { const k = name + ' | ' + sel; if (hit) { seen.add(k); left.delete(k); } else if (!seen.has(k)) left.set(k, size); }
  }
  console.log(few.length, 'pages');
  for (const [k] of [...left].sort()) console.log(k);
  await b.close();
})();
