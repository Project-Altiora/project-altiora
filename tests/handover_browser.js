const fs = require('node:fs');
try { require.resolve('playwright'); } catch { process.exit(77); }
const { chromium } = require('playwright');
if (!fs.existsSync(chromium.executablePath())) process.exit(77);
const { studio, SHAPES } = require('../tools/stills.js');

(async () => {
  const { page, close } = await studio(), faults = [];
  try {
    for (const { name, clear } of SHAPES) {
      const size = name === 'wide' ? [480, 300] : [195, 422];
      const found = await page.evaluate(([w, h, clear]) => {
        canvas.width = w;
        canvas.height = h;
        const pose = studio.direct(w * 1080 / h, clear), gl = canvas.getContext('webgl2'), out = [];
        const shot = (p) => {
          film.draw(pose(p), { width: w, height: h }, null);
          const data = new Uint8Array(w * h * 4);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
          return data;
        };
        const apart = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / (w * h * 3);
        const steps = [], pace = .004;
        let last = shot(0), scene = pose(0).scene, handovers = 0;
        for (let i = 1; i <= 750; i++) {
          const p = i * pace, now = shot(p), next = pose(p).scene;
          steps.push([p, apart(last, now)]);
          if (next !== scene) {
            let a = p - pace, b = p;
            while (b - a > 1e-6) pose((a + b) / 2).scene === scene ? (a = (a + b) / 2) : (b = (a + b) / 2);
            const jump = apart(shot(a), shot(b));
            handovers++;
            if (jump > .4) out.push(`${scene} to ${next} jumps by ${jump.toFixed(2)}`);
          }
          last = now;
          scene = next;
        }
        steps.forEach(([p, v], i) => {
          const near = [...steps.slice(Math.max(0, i - 4), i), ...steps.slice(i + 1, i + 5)].map((x) => x[1]).sort((a, b) => a - b);
          if (v > near[near.length >> 1] * 1.5 + .4) out.push(`the picture jumps at ${p.toFixed(3)}`);
        });
        if (handovers !== 5) out.push(`${handovers} handovers instead of 5`);
        return out;
      }, [...size, clear]);
      faults.push(...found.map((f) => `${name}: ${f}`));
    }
  } finally {
    await close();
  }
  if (faults.length) throw new Error(faults.join('\n'));
  console.log('every handover is seamless');
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
