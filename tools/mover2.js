const fs = require('fs'), { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, bypassCSP: true })).newPage();
  p.on('pageerror', (e) => console.log('ERR', String(e)));
  await p.goto('http://127.0.0.1:4806/about/'); await p.waitForTimeout(800);
  await p.addScriptTag({ content: fs.readFileSync(process.env.ECHO || '/home/user/project-altiora/src/header/echo.js', 'utf8') + ';window.echo = createEcho({ tile: 128 });' });
  await p.evaluate(() => { const b = document.querySelector('.bar').getBoundingClientRect(), sheet = document.createElement('div'), block = document.createElement('i'); sheet.style.cssText = `position:absolute;left:0;top:${b.top - 60}px;width:${innerWidth}px;height:${b.height + 120}px;background:#fff`; block.style.cssText = 'position:absolute;left:0;top:0;width:90px;height:100%;background:#000'; sheet.append(block); document.querySelector('main').append(sheet); window.mover = block.animate([{ transform: 'none' }, { transform: `translateX(${innerWidth - 90}px)` }], { duration: 4000, fill: 'both' }); mover.playbackRate = .002; mover.currentTime = 1200; });
  await p.waitForTimeout(300);
  console.log(await p.evaluate(() => { const out = [echo.heed(0, 128)]; echo.forget(); echo.paint(0, 0, 1440, 1); const g = echo.canvas.getContext('2d'); const row = [...g.getImageData(0, 40, 1440, 1).data]; let from = -1, to = -1; for (let x = 0; x < 1440; x++) if (row[x * 4] < 60) { if (from < 0) from = x; to = x; } out.push(from, to, echo.live(0)); return JSON.stringify(out); }));
  await b.close();
})();
