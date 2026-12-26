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
  { name: 'tall', size: () => [900, 1500], clear: { health: 850, knowledge: 830, opportunity: 800 } },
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
  await page.addScriptTag({ content: `(() => {const PLATES=${JSON.stringify(plates.earth)},STARS=${JSON.stringify(plates.stars)};\n${['story.js', 'film.js', 'loading.js'].map(read).join('\n')}\nwindow.studio={createFilm,direct,uncut,STARS,PLATES,SHOTS,SCENES,CUTS,NARROW,SMALL,GAP};})()` });
  await page.evaluate(async () => {
    window.canvas = document.querySelector('canvas');
    window.film = studio.createFilm(canvas, studio.STARS, studio.PLATES);
    window.picture = async (name) => createImageBitmap(await (await fetch('/' + name + '.webp')).blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
    for (const name of new Set(studio.SHOTS.flatMap((shot) => shot[3]))) film.keep(name, await picture(name));
    for (const scene of Object.keys(studio.SCENES)) await film.linked(scene);
  });
  return { page, close: async () => { await browser.close(); server.close(); } };
}

async function cuts(page) {
  for (const name of await page.evaluate(() => Object.keys(studio.CUTS))) {
    const data = await page.evaluate(async (name) => {
      const { x, width, height, full } = studio.CUTS[name], small = full.map((v) => Math.round(v / studio.SMALL));
      const source = await picture(name), cut = document.createElement('canvas'), pen = cut.getContext('2d', { alpha: false });
      const y = height + studio.GAP, half = studio.GAP / 2;
      [cut.width, cut.height] = [Math.max(width, small[0]), y + small[1]];
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(source, full[0] - 1, 0, 1, full[1], 0, y, cut.width, small[1]);
      pen.drawImage(source, 0, 0, full[0], 1, 0, y - half, small[0], half);
      pen.drawImage(source, x, height - 1, width, 1, 0, height, width, half);
      pen.drawImage(source, x, 0, width, height, 0, 0, width, height);
      pen.drawImage(source, 0, 0, ...full, 0, y, ...small);
      return cut.toDataURL('image/webp', .92);
    }, name);
    save(name + '-narrow.webp', data);
  }
}

function save(name, data) {
  const file = path.join(pictures, name);
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(name, Math.round(fs.statSync(file).size / 1024) + ' KB');
}

async function stills() {
  const { page, close } = await studio();
  try {
    await cuts(page);
    if (process.argv.includes('--cuts')) return;
    for (const { name, size, clear } of SHAPES) {
      for (const [i, scene] of SCENES.entries()) {
        const data = await page.evaluate(([w, h, clear, i, quality]) => {
          canvas.width = w;
          canvas.height = h;
          film.draw(studio.direct(w * 1080 / h, clear)(i), { width: w, height: h }, null);
          return canvas.toDataURL('image/webp', quality);
        }, [...size(scene), clear, i, scene === 'opportunity' ? .88 : .84]);
        save(`still-${scene}-${name}.webp`, data);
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
