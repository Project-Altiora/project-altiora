const { chromium } = require('playwright');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const source = path.join(__dirname, '..', 'src');
const pictures = path.join(source, 'media', 'home', 'film');
const read = (name) => fs.readFileSync(path.join(source, 'journey', name), 'utf8');
const SCENES = ['hero', 'health', 'knowledge', 'opportunity'];
const SHAPES = [
  { name: 'wide', size: (scene) => (scene === 'knowledge' ? [1920, 1080] : [2560, 1080]), clear: { health: 560, knowledge: 540, opportunity: 520 } },
  { name: 'tall', size: () => [900, 1500], clear: { health: 612, knowledge: 520, opportunity: 544 } },
];

async function studio() {
  const server = http.createServer((request, reply) => {
    if (request.url === '/') return reply.setHeader('content-type', 'text/html').end('<canvas></canvas>');
    fs.readFile(path.join(pictures, path.basename(request.url)), (error, data) => (error ? reply.writeHead(404).end() : reply.end(data)));
  }).listen(0, '127.0.0.1');
  await new Promise((go) => server.once('listening', go));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  const plates = JSON.parse(read('plates.json'));
  await page.addScriptTag({ content: `(() => {const PLATES=${JSON.stringify(plates.earth)},STARS=${JSON.stringify(plates.stars)};\n${read('story.js')}\n${read('film.js')}\nwindow.studio={createFilm,direct,STARS,PLATES,NEEDS,SCENES};})()` });
  await page.evaluate(async () => {
    const media = Object.fromEntries(Object.values(studio.NEEDS).flat().map((n) => [n, '/' + n + '.webp']));
    window.canvas = document.querySelector('canvas');
    window.film = studio.createFilm(canvas, media, studio.STARS, studio.PLATES);
    for (const shot of Object.keys(studio.SCENES)) await film.load(shot);
  });
  return { page, close: async () => { await browser.close(); server.close(); } };
}

async function stills() {
  const { page, close } = await studio();
  try {
    for (const { name, size, clear } of SHAPES) {
      for (const [i, scene] of SCENES.entries()) {
        const data = await page.evaluate(([w, h, clear, i, quality]) => {
          canvas.width = w;
          canvas.height = h;
          film.draw(studio.direct(w * 1080 / h, clear)(i), { width: w, height: h }, null);
          return canvas.toDataURL('image/webp', quality);
        }, [...size(scene), clear, i, scene === 'opportunity' ? .88 : .84]);
        const file = path.join(pictures, `still-${scene}-${name}.webp`);
        fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
        console.log(path.basename(file), Math.round(fs.statSync(file).size / 1024) + ' KB');
      }
    }
  } finally {
    await close();
  }
}

module.exports = { studio, SHAPES };
if (require.main === module) {
  stills().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
