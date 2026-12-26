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
    faults.push(...await page.evaluate((shapes) => {
      const DRAWN = { WARM: ['sky'], SEA: ['sea'], PERSON: ['person'], RANGES: ['ranges'], MOUNTAIN: ['mountain'], BANK: ['clouda', 'cloudb'], DECK: ['deck'] };
      const out = [], { SHOTS, SCENES } = studio;
      for (const [w, clear] of shapes) {
        const pose = studio.direct(w, clear);
        for (let i = 0; i <= 30000; i++) {
          const p = i / 10000, s = pose(p), needs = SCENES[s.scene].split(' ').flatMap((d) => DRAWN[d] || []);
          if (s.globe) needs.push('earth' + s.globe.far, ...(s.globe.blend > 1e-6 ? ['earth' + s.globe.near] : []));
          const shots = SHOTS.filter(([, a, b]) => a <= p && (p < b || b === 3));
          if (!shots.length || shots.some(([scene, , , names]) => scene !== s.scene || (p < 3 && needs.some((n) => !names.includes(n))))) out.push(`at ${p} the film draws ${s.scene} with ${needs}, and the list says ${JSON.stringify(shots)}`);
        }
        if (SHOTS.some((s, i) => i && s[1] !== SHOTS[i - 1][2])) out.push('the list of shots has a gap');
      }
      return out.slice(0, 5);
    }, SHAPES.map(({ name, clear }) => [name === 'wide' ? 1728 : 499, clear])));
    faults.push(...await page.evaluate(() => {
      const out = [], gl = canvas.getContext('webgl2'), H = 400, rows = 6;
      for (const [width, height] of [[360, 800], [390, 664], [390, 844], [820, 1180], [1000, 900], [1440, 900]]) for (const knowledge of [480, 600, 720, 840, 930]) {
        const w = Math.round(width * H / height), pose = studio.direct(w * 1080 / H, { health: 760, knowledge, opportunity: 720 }), data = new Uint8Array(w * rows * 4), seen = [], away = [];
        [canvas.width, canvas.height] = [w, H];
        for (let p = 1.4; p < 2.6; p += .02) {
          film.draw(pose(p), { width: w, height: H }, null);
          gl.readPixels(0, 0, w, rows, gl.RGBA, gl.UNSIGNED_BYTE, data);
          let across = 0, down = 0;
          for (let o = 0; o < data.length; o++) if (o % 4 < 3) {
            if ((o >> 2) % w < w - 1) across += Math.abs(data[o] - data[o + 4]) / (rows * (w - 1) * 3);
            if (o < data.length - w * 4) down += Math.abs(data[o] - data[o + w * 4]) / ((rows - 1) * w * 3);
          }
          if (across > 1 && down < across / 3) seen.push(p.toFixed(2));
        }
        for (let p = 1.66; p < 2; p += .01) {
          const { uSun, uPeak } = pose(p), [x, y] = [0, 1].map((k) => (uSun[k] - uPeak[k]) / uPeak[2]);
          if (x < -12 || Math.abs(y - x * 163 / 331) > 15) away.push(p.toFixed(2));
        }
        const { uPeak: [, summit], uSea: [, horizon] } = pose(2.3);
        if (summit > horizon - 60) out.push(`at ${width} by ${height}, with words down to ${knowledge}, the summit stands ${Math.round(horizon - summit)} units above the clouds when they open`);
        if (away.length) out.push(`at ${width} by ${height}, with words down to ${knowledge}, the sun leaves the slope of the mountain from ${away[0]} to ${away[away.length - 1]}`);
        if (seen.length) out.push(`at ${width} by ${height}, with words down to ${knowledge}, the mountain ends above the lower edge, and its last row is drawn out into stripes from ${seen[0]} to ${seen[seen.length - 1]}`);
      }
      return out;
    }));
    faults.push(...await page.evaluate(async (clear) => {
      const out = [], gl = canvas.getContext('webgl2'), H = 1080, B = 16, { CUTS, NARROW } = studio;
      const steps = [0, .3, .7, 1.2, 1.6, 1.9, 2.1, 2.25, 2.34, 2.45, 2.6, 2.72], widths = [450, 499, 607, NARROW];
      const shoot = () => widths.map((w) => {
        const pose = studio.direct(w, clear);
        canvas.width = w;
        canvas.height = H;
        return steps.map((p) => {
          film.draw(pose(p), { width: w, height: H }, null);
          const data = new Uint8Array(w * H * 4);
          gl.readPixels(0, 0, w, H, gl.RGBA, gl.UNSIGNED_BYTE, data);
          return data;
        });
      });
      const whole = shoot();
      for (const name of Object.keys(CUTS)) film.keep(name, studio.uncut(await picture(name + '-narrow'), CUTS[name]));
      shoot().forEach((list, i) => list.forEach((data, k) => {
        const w = widths[i], row = Math.ceil(w / B), blocks = new Float64Array(row * Math.ceil(H / B));
        for (let o = 0; o < data.length; o++) if (o % 4 < 3) blocks[Math.floor((o >> 2) / w / B) * row + Math.floor((o >> 2) % w / B)] += Math.abs(data[o] - whole[i][k][o]) / (B * B * 3);
        const worst = Math.max(...blocks), mean = blocks.reduce((a, b) => a + b, 0) / blocks.length;
        if (worst > 3.5 || mean > .5) out.push(`a screen ${w} units wide shows other pictures at ${steps[k]}: ${mean.toFixed(2)} apart, ${worst.toFixed(1)} at the worst place`);
      }));
      return out;
    }, SHAPES[1].clear));
  } finally {
    await close();
  }
  if (faults.length) throw new Error(faults.join('\n'));
  console.log('every handover is seamless');
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
