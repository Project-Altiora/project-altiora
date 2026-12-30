const { open } = require('./three.js'); const fs = require('fs');
(async () => { const b = await open('chromium'), p = await b.newPage({ viewport: { width: 1500, height: 500 } }); const [out, ...files] = process.argv.slice(2);
await p.setContent('<body style="margin:8px;background:#667;display:flex;gap:8px;align-items:flex-start">' + files.map((f) => { const m = f.endsWith('svg') ? 'image/svg+xml' : f.endsWith('avif') ? 'image/avif' : 'image/webp'; return `<img style="height:480px" src="data:${m};base64,${fs.readFileSync(f).toString('base64')}">`; }).join('') + '</body>');
await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await p.screenshot({ path: out, fullPage: true }); await b.close(); })();
