const src = require('fs').readFileSync('./motion.js', 'utf8').replace(/export /g, '').replace("Object.assign(w, { t, way });", "if (globalThis.SAY) console.log(Math.round(t), size, 'flow', w.flow.toFixed(0), 'floor', w.floor.toFixed(0), 'peak', w.peak.toFixed(0), 'up', w.up, 'drop', w.drop, 'fresh', fresh, 'spent', w.spent, 'since', Math.round(w.since)); Object.assign(w, { t, way });");
const { createWheel } = new Function(src + ';return { createWheel }')();
const text = '-306:2 -298:4 -289:6 -281:10 -273:10 -264:13 -256:15 -248:19 -239:18 -231:16 -223:17 -214:16 -206:16 -198:15 -189:15 -181:15 -173:14 -164:14 -156:14 -148:14 -139:13 -131:12 -123:13 -114:12 -106:12 -98:12 -89:11 0:55 17:114 33:190 50:190 67:159';
const w = createWheel(() => {}); globalThis.SAY = 1;
for (const p of text.split(' ')) { const [t, d] = p.split(':').map(Number); w({ deltaY: d, deltaMode: 0, timeStamp: t + 306, wheelDeltaY: -3 * d }, {}); }
