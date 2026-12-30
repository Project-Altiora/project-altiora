const { chromium } = require('playwright');
const path = require('path');

const cfg = JSON.parse(process.argv[2]);
const out = { problems: [], steps: [], axe: {}, posts: [], data: {} };
const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

function expect(cond, what) { if (!cond) throw new Error(what); }

async function rules(values) {
  const r = await axe.run(document, { runOnly: { type: 'tag', values } }), y = scrollY;
  for (const x of r.violations.filter((v) => v.id === 'target-size')) {
    const small = [];
    for (const n of x.nodes) {
      const e = document.querySelector(n.target[n.target.length - 1]);
      e.scrollIntoView({ block: 'center', behavior: 'instant' });
      await new Promise((ok) => setTimeout(ok, 150));
      if ((await axe.run(e, { runOnly: ['target-size'] })).violations.length) small.push(n);
    }
    x.nodes = small;
  }
  if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' });
  return { violations: r.violations.filter((v) => v.nodes.length), passes: r.passes };
}

const settled = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished' || a.playState === 'paused' || a.effect.getComputedTiming().endTime > 1e5), null, { timeout: 8000 });

const arrived = (page, end) => page.waitForFunction((end) => {
  const on = window.altioraPassage;
  return (location.pathname + location.hash).endsWith(end) && document.readyState === 'complete' && !(on && (on.goal || on.moving || [on.cloud, ...on.ways].some((w) => w.state !== 'off')));
}, end, { timeout: 30000 });

async function visit(browser, { width, session, allowed = [], options = {}, name = '' }) {
  const ctx = await browser.newContext({ viewport: { width, height: options.height || 900 }, deviceScaleFactor: 2, userAgent: CHROME, bypassCSP: true, locale: 'en-GB', ...options.context });
  await ctx.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); });
  if (session) await ctx.addCookies([{ name: '__Host-altiora-session', value: session, domain: '127.0.0.1', path: '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  const page = await ctx.newPage(), tag = name + width;
  page.on('pageerror', (e) => out.problems.push(tag + ' pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) out.problems.push(tag + ' console: ' + m.text()); });
  page.on('request', (r) => { if (r.method() === 'POST') out.posts.push(new URL(r.url()).pathname); });
  page.on('response', (r) => {
    const p = new URL(r.url()).pathname;
    if (r.status() === 501 && p === '/api/stats') return;
    if (r.status() >= 400 && !allowed.some(([code, at]) => code === r.status() && p.startsWith(at))) out.problems.push(tag + ' ' + r.status() + ' ' + p);
  });
  const kit = {
    page, ctx, width,
    async axe(what) {
      await settled(page);
      await page.addScriptTag({ path: cfg.axe });
      const r = await page.evaluate(rules, TAGS);
      const v = r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, target: x.nodes.slice(0, 4).map((n) => n.target.join(' ')) }));
      out.axe[what + '-' + tag] = { violations: v, passes: r.passes.length };
      if (v.length) out.problems.push(what + '-' + tag + ' axe: ' + JSON.stringify(v));
    },
    async shot(what, selector) {
      if (selector) await page.locator(selector).first().evaluate((e) => { e.scrollIntoView({ block: 'start' }); const h = document.querySelector('header'); window.scrollBy(0, -((h ? h.offsetHeight : 0) + 16)); });
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(cfg.shots, what + '-' + tag + '.png') });
    },
    async step(what, fn) {
      try { await fn(); out.steps.push(tag + ' ' + what); return true; }
      catch (e) { out.problems.push(tag + ' ' + what + ': ' + String(e).slice(0, 900)); return false; }
    },
    async fits(what) {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 0) out.problems.push(what + '-' + tag + ' scrolls sideways by ' + over + 'px');
    },
    close: () => ctx.close(),
  };
  return kit;
}

function run(main, options) {
  (async () => {
    const browser = await chromium.launch(options);
    try { await main(browser); }
    catch (e) { out.problems.push('stopped: ' + (e.stack || e)); }
    finally { await browser.close(); }
    process.stdout.write(JSON.stringify(out));
  })();
}

module.exports = { cfg, out, expect, visit, run, settled, arrived };
