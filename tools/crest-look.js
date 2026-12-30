const { open } = require('./three.js'), fs = require('fs');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1000, height: 560 }, deviceScaleFactor: 2 })).newPage();
  const code = fs.readFileSync('/home/user/project-altiora/static/tide.js', 'utf8').replace("document.getElementById("cards").tide = {", 'window.crest = crest; document.getElementById("cards").tide = {');
  await p.setContent('<body style="margin:0;background:#f6ecdc;color:#1d155c"><div id="found"></div><div class="shelf"><div id="cards"></div><div id="empty"></div></div><script>window.hear=()=>{}</script><style>svg{display:block;fill:currentColor;margin:14px 0}</style></body>');
  await p.addScriptTag({ content: code });
  await p.evaluate(() => { for (const [w, k] of [[900, 'stay'], [900, 'go'], [900, 'come'], [346, 'stay'], [346, 'go']]) { const s = crest(w, k), d = document.createElement('div'); d.style.cssText = `width:${w}px;overflow:hidden;margin:8px 20px`; s.style.marginLeft = -(w - (w - 420) / 2) + 'px'; d.append(s); document.body.append(d); } });
  await p.screenshot({ path: process.argv[2], type: 'jpeg', quality: 90 }); await b.close();
})();
