const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.goto('http://127.0.0.1:4806/about/'); await p.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 }))); await p.waitForTimeout(1500);
  await p.evaluate(() => { const b = document.querySelector('.bar').getBoundingClientRect(), sheet = document.createElement('div'), block = document.createElement('i'); sheet.style.cssText = `position:absolute;left:0;top:${b.top - 60}px;width:${innerWidth}px;height:${b.height + 120}px;background:#fff`; block.style.cssText = 'position:absolute;left:0;top:0;width:90px;height:100%;background:#000'; sheet.append(block); document.querySelector('main').append(sheet); window.mover = block.animate([{ transform: 'none' }, { transform: `translateX(${innerWidth - 90}px)` }], { duration: 4000, fill: 'both' }); mover.playbackRate = .002; mover.currentTime = 1200; });
  await p.waitForTimeout(800); await p.screenshot({ path: process.argv[2], clip: { x: 0, y: 0, width: 1440, height: 160 } });
  console.log(await p.evaluate(() => JSON.stringify([mover.playState, mover.currentTime, document.querySelector('main > div:last-child > i').getBoundingClientRect().x])));
  await b.close();
})();
