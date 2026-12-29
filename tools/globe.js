const fs = require('fs'), dir = '/home/user/project-altiora/src/journey/';
const plates = JSON.parse(fs.readFileSync(dir + 'plates.json', 'utf8'));
const { direct, SHOTS, track } = new Function('PLATES', 'STARS', fs.readFileSync(dir + 'story.js', 'utf8') + ';return { direct, SHOTS, track };')(plates.earth, plates.stars);
module.exports = { direct, SHOTS, track, plates };
if (require.main === module) {
  const wide = direct(1728, { hero: 700, health: 500, knowledge: 600, opportunity: 640 }), tall = direct(499, { hero: 700, health: 560, knowledge: 640, opportunity: 640 });
  for (let p = 2.6; p <= 3.0001; p += .02) {
    const a = wide(Math.min(p, 3)), b = tall(Math.min(p, 3));
    const f = (g) => g.map((v) => Math.round(v)).slice(0, 3).join(',');
    console.log(p.toFixed(2), 'wide', a.scene.padEnd(7), f(a.uGlobe), 'left', Math.round(a.uGlobe[0] - a.uGlobe[2]), 'top', Math.round(a.uGlobe[1] - a.uGlobe[2]), 'sun', a.uSun.map(Math.round).join(','), '| tall', f(b.uGlobe), 'top', Math.round(b.uGlobe[1] - b.uGlobe[2]), 'sun', b.uSun.map(Math.round).join(','));
  }
}
