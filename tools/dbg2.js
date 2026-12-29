const fs = require('fs');
const src = fs.readFileSync('/home/user/project-altiora/src/journey/gestures.js', 'utf8').replace('const speed = heard(time - WINDOW, time) / WINDOW, rose', "console.log(Math.round(time), size, 'pause', JSON.stringify(pause), 'peak', peak.toFixed(2), 'low', low.toFixed(2), 'speed', (heard(time - WINDOW, time) / WINDOW).toFixed(2), notched());const speed = heard(time - WINDOW, time) / WINDOW, rose");
const createGestures = new Function('const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));' + src + '\nreturn createGestures;')();
let t2 = fs.readFileSync('/tmp/claude-0/s/060437587266/scratchpad/tools/dbg.js', 'utf8').split("console.log('apart'")[0];
new Function('require', 'process', 'createGestures', t2 + "const ears = createGestures(); for (const [t, by] of [...first, ...second.slice(0, 8)]) { const w = ears.hear(t, by); if (w) console.log('   ', Math.round(t), by, w); }")(require, process, createGestures);
