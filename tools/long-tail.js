const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage();
  await p.addInitScript(() => { for (const n of ['drawArrays', 'drawElements']) WebGL2RenderingContext.prototype[n] = () => {}; window.ev = []; addEventListener('wheel', (e) => ev.push([Math.round(e.timeStamp), e.deltaY, Math.round(performance.now()), e.wheelDeltaY, window.altioraStage ? altioraStage.motion.to : -1]), { capture: true, passive: true }); });
  await p.goto('http://127.0.0.1:4820/#health'); await p.mouse.move(5, 5); await p.mouse.move(400, 300);
  await p.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 60000 });
  const cdp = await c.newCDPSession(p);
  const sizes = [.02, .1, .3, .6, .9, 1].map((v) => v * 90); while (sizes[sizes.length - 1] > 1) sizes.push(sizes[sizes.length - 1] * .97);
  const start = Date.now(), sent = [];
  for (let i = 0; i < sizes.length; i++) { const early = start + i * 16 - Date.now(); if (early > 0) await p.waitForTimeout(early); sent.push(cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 400, y: 300, deltaX: 0, deltaY: Math.max(1, Math.round(sizes[i])), timestamp: (start + i * 16) / 1000 })); }
  await Promise.all(sent); await p.waitForTimeout(2500);
  const ev = await p.evaluate(() => ev); let last = 0;
  console.log(ev.length, ev.map((e, i) => { const g = i ? e[0] - ev[i - 1][0] : 0; return g + ':' + e[1] + (e[4] !== last ? (last = e[4], '>' + e[4]) : ''); }).join(' '));
  console.log('ends at', await p.evaluate(() => altioraStage.motion.to), 'wheelDelta', ev[5][3], ev[5][1]);
  await b.close();
})();
