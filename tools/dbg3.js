const fs = require('fs');
const src = fs.readFileSync('/home/user/project-altiora/src/journey/gestures.js', 'utf8');
const createGestures = new Function('const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));' + src + '\nreturn createGestures;')();
let t = fs.readFileSync('/home/user/project-altiora/tests/gestures.js', 'utf8').replace(/__dirname/g, "'/home/user/project-altiora/tests'").replace('seed <= +(process.argv[2] || 400)', 'seed <= +process.argv[2]').replace('let seed = 1', 'let seed = +process.argv[2]').replace("{ got: run(late), late: late.slice(0, 12) }", "{ got: run(late), late: late.map((e, i) => [Math.round(e[0]), e[1]]) }");
new Function('require', 'process', t)(require, process);
