const fs = require('fs');
let t = fs.readFileSync('/home/user/project-altiora/tests/gestures.js', 'utf8').replace(/__dirname, '\.\.'/g, "'/home/user/project-altiora'");
let src = fs.readFileSync('/home/user/project-altiora/src/journey/gestures.js', 'utf8');
const seeds = process.argv.slice(2).map(Number);
src = src.replace("if (time - at > 190) pause = null;", "if (time - at > 190) pause = null;")
  .replace("return true;\n    }\n    if (time - stepped < 180", "return (globalThis.why = 'doubt ' + JSON.stringify(doubt)), true;\n    }\n    if (time - stepped < 180")
  .replace("given > 1.35 * speed * (time - at))) return true;", "given > 1.35 * speed * (time - at))) return (globalThis.why = 'pause ' + JSON.stringify(pause) + ' size ' + size), true;")
  .replace("return rose;", "if (rose) globalThis.why = 'rose ' + JSON.stringify({ speed, low, peak }); return rose;")
  .replace("return now >= 60", "if (now >= 60 && now >= .75 * heard(from, from + half)) globalThis.why = 'on ' + now; return now >= 60");
t = t.replace("source('gestures.js')", JSON.stringify(src));
t = t.replace("if (what) steps.push({ t, what, way: ears.way });", "if (what) steps.push({ t, what, way: ears.way, why: globalThis.why }), globalThis.why = '';");
t = t.replace(/for \(let seed = 1; seed <= [^;]+; seed\+\+\)/, `for (const seed of [${seeds}])`);
t = t.replace("late: late.slice(0, 12)", "late: late.map(([t, b]) => Math.round(t) + ':' + b).join(' ')");
eval(t.replace("process.stdout.write(JSON.stringify({ problems: problems.slice(0, 40), count: problems.length, slowest }));", "for (const p of problems) console.log(p.replace(/\\\\\"/g, '\"').slice(0, 2600) + '\\n');"));
