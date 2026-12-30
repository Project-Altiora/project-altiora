const { open } = require('../tools/three.js');
(async () => { const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })).newPage(); await p.goto('http://127.0.0.1:4910/passage/look.html'); await p.waitForTimeout(400); console.log(await p.title()); await p.screenshot({ path: 'look.png' }); await b.close(); })();
