const { chromium } = require('playwright');

const cfg = JSON.parse(process.argv[2]);
const out = { problems: [], steps: [] };

const frame = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

async function digest(crop) {
  return crop.evaluate(el => {
    const d = el.querySelector('canvas').getContext('2d').getImageData(0, 0, 720, 720).data;
    let h = 0, lit = 0;
    for (let i = 0; i < d.length; i += 4) { h = (h * 31 + d[i] + d[i + 1]) >>> 0; if (d[i + 3]) lit++; }
    return { h, lit };
  });
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.on('pageerror', e => out.problems.push(width + ' pageerror: ' + e));
      page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) out.problems.push(width + ' console: ' + m.text()); });
      page.on('response', r => {
        const path = new URL(r.url()).pathname;
        if (r.status() >= 400 && !(r.status() === 401 && path === '/api/account/me')) out.problems.push(width + ' ' + r.status() + ' ' + path);
      });
      await page.goto(cfg.base + '/account/');
      await page.fill('#a-username', cfg.user);
      await page.fill('#a-password', cfg.password);
      await page.click('#signin button[type=submit]');
      await page.waitForSelector('#me:not([hidden])', { timeout: 15000 });
      out.steps.push(width + ': signed in');
      await page.setInputFiles('#picture input[type=file]', cfg.wide);
      const crop = page.locator('#picture [data-crop]');
      await crop.waitFor({ state: 'visible', timeout: 15000 });
      await frame(page);
      const first = await digest(crop);
      if (!first.lit) out.problems.push(width + ': the editor canvas is empty after choosing a picture');
      await crop.focus();
      await page.keyboard.press('+');
      await page.keyboard.press('+');
      await page.keyboard.press('ArrowLeft');
      await frame(page);
      const zoomed = await digest(crop);
      if (zoomed.h === first.h) out.problems.push(width + ': zoom and move by keyboard changed nothing on the canvas');
      const box = await crop.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 25, { steps: 6 });
      await page.mouse.up();
      await frame(page);
      const dragged = await digest(crop);
      if (dragged.h === zoomed.h) out.problems.push(width + ': dragging changed nothing on the canvas');
      out.steps.push(width + ': picture chosen, zoomed and moved by keyboard, and dragged');
      await page.screenshot({ path: cfg.shots + '/member-picture-editor-' + width + '.png', fullPage: false });
      await page.click('#picture button[type=submit]');
      await page.waitForFunction(() => { const d = document.getElementById('picture-done'); return d && !d.hidden && d.textContent.length > 5; }, null, { timeout: 15000 });
      out.steps.push(width + ': ' + (await page.textContent('#picture-done')).trim());
      await page.close();
    }
  } catch (e) {
    out.problems.push('error: ' + (e && e.stack || e));
  }
  await browser.close();
  console.log(JSON.stringify(out));
})();
