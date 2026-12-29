const fs = require('fs');
const R = process.argv[2] || '/home/user/project-altiora';
const src = fs.readFileSync(R + '/src/journey/story.js', 'utf8');
const plates = JSON.parse(fs.readFileSync(R + '/src/journey/plates.json', 'utf8'));
const direct = new Function('PLATES', 'STARS', src + '\nreturn direct;')(plates.earth, plates.stars);
module.exports = { direct };
if (require.main === module) for (const [width, height] of [[390, 844], [820, 1180], [1440, 900]]) for (const knowledge of [480, 600, 720, 840]) {
  const pose = direct(width * 1080 / height, { health: 760, knowledge, opportunity: 720 });
  console.log(width, knowledge, [1.62, 1.66, 1.69, 1.72, 1.76, 1.8, 1.85, 1.9, 1.95, 1.99].map((p) => {
    const { uSun, uPeak } = pose(p), x = (uSun[0] - uPeak[0]) / uPeak[2], y = (uSun[1] - uPeak[1]) / uPeak[2];
    return `${p}: ${uPeak.slice(0, 3).map((v) => +v.toFixed(2))} s ${uSun.map((v) => v | 0)} x ${x.toFixed(1)} off ${(y - x * 163 / 331).toFixed(1)}`;
  }).join('\n   '));
}
