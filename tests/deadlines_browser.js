const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const cfg = JSON.parse(process.argv[2]);
const out = { problems: [], axe: {}, contrast: {}, keyboard: {}, shots: [] };
const tag = cfg.lang + '-' + cfg.width;
const after = cfg.mode === 'after';

async function axe(page, name) {
  if (!after) return;
  await page.addScriptTag({ path: cfg.axe });
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  const v = r.violations.map(x => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, target: x.nodes.slice(0, 3).map(n => n.target.join(' ')) }));
  out.axe[name + '-' + tag] = { violations: v, passes: r.passes.length };
  if (v.length) out.problems.push(name + '-' + tag + ' axe: ' + JSON.stringify(v));
}

async function shot(page, name, full = true) {
  const file = path.join(cfg.shots, cfg.mode + '-' + name + '-' + tag + '.png');
  await page.screenshot({ path: file, fullPage: full });
  out.shots.push(path.basename(file));
}

async function tabTo(page, test, what, max = 600) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(test)) return i + 1;
  }
  throw new Error(tag + ': keyboard never reached ' + what);
}

async function contrast(page, name, selector) {
  const r = await page.evaluate(sel => {
    const el = document.querySelector(sel);
    if (!el || el.hidden || !el.offsetParent) return null;
    const parse = c => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
    let fg = parse(getComputedStyle(el).color);
    let bgEl = el, bg;
    while (bgEl) { bg = parse(getComputedStyle(bgEl).backgroundColor); if (bg.a > 0) break; bgEl = bgEl.parentElement; }
    if (!bgEl) bg = { r: 255, g: 255, b: 255, a: 1 };
    const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const L = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
    const mix = (c, under) => ({ r: c.r * c.a + under.r * (1 - c.a), g: c.g * c.a + under.g * (1 - c.a), b: c.b * c.a + under.b * (1 - c.a) });
    fg = mix(fg, bg);
    const a = L(fg), b = L(bg);
    const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
    return { text: el.textContent.trim(), color: hex(fg), background: hex(bg), ratio: Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100,
             size: getComputedStyle(el).fontSize, weight: getComputedStyle(el).fontWeight };
  }, selector);
  if (!r) { out.problems.push(tag + ': no visible ' + name + ' to measure'); return; }
  out.contrast[name + '-' + tag] = r;
  if (r.ratio < 4.5) out.problems.push(tag + ': ' + name + ' contrast ' + r.ratio);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: cfg.width, height: 900 }, deviceScaleFactor: cfg.scale || 1, acceptDownloads: true,
    timezoneId: cfg.timezone, locale: cfg.lang === 'ar' ? 'ar' : 'en-GB' });
  await ctx.addInitScript(l => {
    if (l === 'ar') document.addEventListener('DOMContentLoaded', () => { document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'; });
  }, cfg.lang);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(cfg.now));
  page.on('pageerror', e => out.problems.push(tag + ' pageerror: ' + e));
  page.on('console', m => { if (m.type() === 'error') out.problems.push(tag + ' console: ' + m.text()); });
  try {
    await page.goto(cfg.base + '/opportunities/');
    await page.waitForLoadState('networkidle');
    await shot(page, 'finder');
    await axe(page, 'finder');
    if (after) {
      out.badges = await page.evaluate(() => [...document.querySelectorAll('#cards .opp:not([hidden])')].map(c => ({
        id: c.dataset.id, badges: [...c.querySelectorAll('.opp-top .badge:not([hidden])')].map(b => b.textContent + ' [' + b.className + ']'),
        checked: (c.querySelector('.checked') || {}).textContent || '' })));
      await contrast(page, 'closing-soon-badge', '#o-synthetic-closing-soon [data-status-badge]');
      await contrast(page, 'countdown', '#o-synthetic-closing-soon [data-countdown]');
      await contrast(page, 'countdown-far-off', '#o-synthetic-far-off [data-countdown]');
      await contrast(page, 'open-badge', '#o-synthetic-far-off [data-status-badge]');
      await contrast(page, 'opens-date-badge', '#o-synthetic-opens-soon [data-status-badge]');
      await contrast(page, 'closed-badge', '#o-synthetic-closed [data-status-badge]');
      await contrast(page, 'not-announced-badge', '#o-synthetic-not-announced [data-status-badge]');
      await contrast(page, 'last-checked', '#o-synthetic-far-off .checked');
    }
    for (const id of cfg.states) {
      await page.goto(cfg.base + '/opportunities/' + id + '/');
      await page.waitForLoadState('networkidle');
      await shot(page, 'listing-' + id.replace('synthetic-', ''));
      await axe(page, 'listing-' + id.replace('synthetic-', ''));
      if (after) out.keyboard['page-' + id + '-' + tag] = await page.evaluate(() => [...document.querySelectorAll('.detail .opp-top .badge:not([hidden])')].map(b => b.textContent));
    }

    await page.goto(cfg.base + '/opportunities/');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => { localStorage.clear(); document.activeElement && document.activeElement.blur(); });
    await page.reload();
    await page.waitForLoadState('networkidle');
    const kb = [];
    if (await page.isVisible('#filters-toggle')) {
      const n = await tabTo(page, () => document.activeElement && document.activeElement.id === 'filters-toggle', 'More filters');
      await page.keyboard.press('Enter');
      kb.push('tabbed ' + n + ' times to "More filters", pressed Enter');
    }
    const steps = await tabTo(page, () => document.activeElement && document.activeElement.name === 'open', 'the open now box');
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
    const count = await page.textContent('#count');
    kb.push('tabbed ' + steps + ' times to "Open now or all year", pressed Space: ' + count);
    if (!/^\d+ of \d+ listings$/.test(count.trim())) out.problems.push(tag + ': filtering by keyboard did not filter: ' + count);
    for (const id of ['synthetic-closing-soon', 'synthetic-far-off']) {
      await tabTo(page, new Function('return document.activeElement && document.activeElement.getAttribute("data-save") === ' + JSON.stringify(id)), 'Save on ' + id);
      await page.keyboard.press('Enter');
      const pressed = await page.getAttribute('[data-save="' + id + '"]', 'aria-pressed');
      kb.push('Save on ' + id + ' with Enter: aria-pressed=' + pressed);
      if (pressed !== 'true') out.problems.push(tag + ': saving ' + id + ' by keyboard failed');
    }
    kb.push('tray: ' + (await page.textContent('#tray-text')));
    await page.locator('#tray').scrollIntoViewIfNeeded();
    await shot(page, 'saved-tray', false);
    await axe(page, 'saved-tray');
    if (after) {
      await contrast(page, 'tray-text', '#tray-text');
      if (await page.locator('#tray-open').isVisible()) { await page.focus('#tray-open'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
      await page.focus('#show-saved');
      await tabTo(page, () => document.activeElement && document.activeElement.id === 'saved-ics', 'the saved calendar button', 10);
      const [dl] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
      const file = path.join(cfg.shots, 'saved-deadlines-' + tag + '.ics');
      await dl.saveAs(file);
      const ics = fs.readFileSync(file, 'utf8');
      out.ics = { file: path.basename(file), name: dl.suggestedFilename(), events: (ics.match(/BEGIN:VEVENT/g) || []).length,
                  week: (ics.match(/TRIGGER:-P7D/g) || []).length, three: (ics.match(/TRIGGER:-P3D/g) || []).length,
                  starts: ics.match(/DTSTART:\S+/g) };
      kb.push('Enter on "Add saved deadlines to my calendar": downloaded ' + dl.suggestedFilename() + ' with ' + out.ics.events + ' deadlines');
      if (out.ics.events !== 2 || out.ics.week !== 2 || out.ics.three !== 2) out.problems.push(tag + ': calendar file ' + JSON.stringify(out.ics));
    }
    out.keyboard['run-' + tag] = kb;
  } catch (e) {
    out.problems.push(tag + ': ' + e.message);
  }
  if (after) {
    const nojs = await browser.newContext({ viewport: { width: cfg.width, height: 900 }, javaScriptEnabled: false, timezoneId: cfg.timezone });
    const p2 = await nojs.newPage();
    for (const id of ['synthetic-closing-soon', 'synthetic-closes-today']) {
      await p2.goto(cfg.base + '/opportunities/' + id + '/');
      const text = await p2.innerText('main');
      out.keyboard['no-javascript-' + id + '-' + tag] = text.split('\n').filter(l => /Deadline|Open now|Clos/.test(l)).slice(0, 4);
      if (/Closes (today|tomorrow|in)|Closing soon/.test(text)) out.problems.push(tag + ': a countdown shows without JavaScript on ' + id);
    }
    await p2.goto(cfg.base + '/opportunities/synthetic-closing-soon/');
    await p2.screenshot({ path: path.join(cfg.shots, 'after-nojs-listing-closing-soon-' + tag + '.png'), fullPage: true });
    const t2 = await p2.goto(cfg.base + '/opportunities/');
    const finder = await p2.innerText('main');
    if (/Closes (today|tomorrow|in)|Closing soon(?!est)/.test(finder)) out.problems.push(tag + ': a countdown shows without JavaScript on the finder');
    await nojs.close();
  }
  await browser.close();
  process.stdout.write(JSON.stringify(out));
})();
