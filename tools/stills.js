const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..'), pictures = path.join(root, 'src', 'media', 'home', 'film');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const SCENES = ['hero', 'health', 'knowledge', 'opportunity'];
const STILLS = [
  { name: 'wide', view: [1600, 1000], sharp: 1.5, windows: [1040, 1280, 1600, 1920, 2560] },
  { name: 'tall', view: [390, 700], sharp: 2, calm: SCENES.map(() => [[22, 60, 346, 170]]) },
];
const LARGE = 6;
const PRINTS = [
  { name: 'person', x: 1, view: [360, 640], cut: [0, 130, 360, 480], calm: [[18, 142, 313, 144], [18, 282, 193, 24]] },
  { name: 'wave', x: 0.33, view: [360, 640], cut: [0, 130, 360, 480], calm: [[18, 142, 313, 104], [18, 242, 24, 24]] },
  { name: 'mountain', x: 2, view: [360, 560], cut: [0, 80, 360, 480], calm: [[18, 92, 313, 164], [18, 252, 277, 24]] },
  { name: 'earth', x: 3, view: [360, 560], cut: [0, 80, 360, 480], calm: [[18, 92, 313, 144], [18, 232, 193, 24]], margin: [[-40, 0, 4, 560], [356, 0, 400, 560]] },
  { name: 'stamp', x: 4, view: [360, 480], stamp: { x: 80, y: 122, w: 200, h: 236 }, cut: [97, 157, 166, 166], calm: [[18, 12, 313, 64], [18, 72, 253, 24]] },
];
const PACK = `
import os, sys
from PIL import Image
folder, out = sys.argv[1:]
for name in sorted(n for n in os.listdir(folder) if n.startswith('still-')):
    base = name[:-4]
    im = Image.open(os.path.join(folder, name)).convert('RGB')
    im.save(os.path.join(out, base + '.avif'), quality=52, speed=2)
    w = 1600 if '-wide' in base else 600
    (im if im.width <= w else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)).save(os.path.join(out, base + '.webp'), quality=64, method=6)
    print(base, *('%s %d KB' % (kind, os.path.getsize(os.path.join(out, base + '.' + kind)) / 1024) for kind in ('avif', 'webp')))
`;

function quiet(page, { calm, margin }) {
  const block = calm.map(([left, top, width, height]) => `<i class="solid" style="left:${left}px;top:${top}px;width:${width}px;height:${height}px"></i>`).join('');
  return page.replace(/(<div class="words" data-stage="\d">)[\s\S]*?(<\/div>)/g, (all, open, close) => `${open}<p>${block}</p>${close}`)
    .replace('<div class="stage"', `<div class="stage" data-margin="${JSON.stringify(margin)}"`).replace('</head>', '<style>.bar{display:none!important}.words{visibility:hidden}.words p{position:fixed;height:1px;margin:0}.words .solid{position:fixed;min-height:0;padding:0}</style></head>');
}

async function room(browser, base, { view: [unit], windows }) {
  const languages = ['', ...fs.readdirSync(path.join(root, 'content', 'i18n')).map((file) => path.basename(file, '.json') + '/')], rows = SCENES.map(() => []), STEP = 10;
  for (const language of languages) {
    const context = await browser.newContext({ reducedMotion: 'reduce' }), page = await context.newPage();
    await page.goto(base + language);
    await page.evaluate(() => document.fonts.ready);
    for (const width of windows) {
      await page.setViewportSize({ width, height: Math.round(width * 0.625) });
      const lines = await page.evaluate(([scenes, k]) => scenes.map((name) => {
        const scene = document.querySelector('.scene.' + name), { top } = scene.getBoundingClientRect(), walk = document.createTreeWalker(scene.querySelector('.words'), NodeFilter.SHOW_TEXT), found = [...scene.querySelectorAll('.solid')].map((e) => e.getBoundingClientRect());
        for (let text = walk.nextNode(); text; text = walk.nextNode()) if (text.data.trim()) {
          const range = document.createRange();
          range.selectNodeContents(text);
          found.push(...range.getClientRects());
        }
        return found.filter((b) => b.width > 1).map((b) => [b.top - top, document.dir === 'rtl' ? innerWidth - b.left : b.right, b.bottom - top].map((v) => v * k));
      }), [SCENES, unit / width]);
      lines.forEach((list, n) => { for (const [b, c, d] of list) for (let i = Math.floor(b / STEP); i * STEP < d; i++) rows[n][i] = Math.max(rows[n][i] || 0, Math.ceil(c)); });
    }
    await context.close();
  }
  return rows.map((row) => row.reduce((blocks, wide, i) => {
    const last = blocks[blocks.length - 1];
    if (last && last[1] + last[3] === i * STEP && Math.abs(last[2] - wide) < STEP) { last[2] = Math.max(last[2], wide); last[3] += STEP; } else blocks.push([0, i * STEP, wide, STEP]);
    return blocks;
  }, []));
}

async function studio() {
  const server = http.createServer((request, reply) => {
    const [address, calm] = request.url.split('?'), file = path.join(root, decodeURIComponent(address).replace(/\/$/, '/index.html'));
    fs.readFile(file, (error, data) => {
      if (error || /\/glass\.\w+\.js$/.test(file)) return reply.writeHead(404).end();
      reply.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream').end(calm ? quiet(String(data), JSON.parse(decodeURIComponent(calm))) : data);
    });
  }).listen(0, '127.0.0.1');
  await new Promise((go) => server.once('listening', go));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'stills-'));
  const shoot = async (name, x, { view: [width, height], sharp, cut = [0, 0, width, height], margin = [], stamp }, calm, language = '') => {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: sharp }), page = await context.newPage();
    const base = `http://127.0.0.1:${server.address().port}/`, ready = () => page.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 60000 });
    await page.goto(`${base}${language}?${encodeURIComponent(JSON.stringify({ calm, margin }))}`, { referer: base });
    await page.keyboard.press('Shift');
    await ready();
    await page.evaluate(([x, sharp, stamp]) => {
      Object.assign(altioraStage.state, { ratio: sharp }, x % 1 && { talk: [1, 0, 0, 0] }, stamp && { stamp });
      altioraStage.seek(x);
    }, [x, sharp, stamp]);
    await ready();
    const data = await page.evaluate(([x, cut, sharp]) => {
      altioraStage.seek(x);
      const sheet = document.createElement('canvas');
      [sheet.width, sheet.height] = [cut[2] * sharp, cut[3] * sharp];
      const pen = sheet.getContext('2d');
      pen.fillStyle = '#0b0a2a';
      pen.fillRect(0, 0, sheet.width, sheet.height);
      pen.drawImage(document.querySelector('.picture'), ...cut.map((v) => v * sharp), 0, 0, sheet.width, sheet.height);
      return sheet.toDataURL('image/png');
    }, [x, cut, sharp]);
    await context.close();
    fs.writeFileSync(path.join(folder, name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
  };
  return { shoot, folder, room: (shape) => room(browser, `http://127.0.0.1:${server.address().port}/`, shape), close: async () => { await browser.close(); server.close(); fs.rmSync(folder, { recursive: true }); } };
}

async function stills() {
  const { shoot, folder, room, close } = await studio(), only = process.argv[2] || '';
  try {
    for (const shape of STILLS.filter(({ name }) => SCENES.some((scene) => `still-${scene}-${name}-rtl`.includes(only)))) {
      const calm = shape.calm || await room(shape);
      for (const [n, scene] of SCENES.entries()) if (`still-${scene}-${shape.name}`.includes(only)) await shoot(`still-${scene}-${shape.name}`, n, shape, calm[n]);
      const mirrored = calm[3].map(([left, top, width, height]) => [shape.view[0] - left - width, top, width, height]);
      if (`still-opportunity-${shape.name}-rtl`.includes(only)) await shoot(`still-opportunity-${shape.name}-rtl`, 3, shape, mirrored, 'ar/');
    }
    for (const { name, x, calm, ...shape } of PRINTS) if (`print-${name}`.includes(only)) await shoot('print-' + name, x, { ...shape, sharp: LARGE }, calm);
    const python = process.env.PYTHON || 'python3';
    execFileSync(python, ['-c', PACK, folder, pictures], { stdio: 'inherit' });
    execFileSync(python, [path.join(__dirname, 'trace.py'), folder, pictures, String(LARGE)], { stdio: 'inherit' });
  } finally {
    await close();
  }
}

if (require.main === module) {
  stills().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
