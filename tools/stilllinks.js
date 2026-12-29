const { chromium } = require('playwright');
const { GL } = require('./cam.js');
const [,, base, rounds = '3'] = process.argv;
const wait = (ms) => new Promise((go) => setTimeout(go, ms));
const LOOK = () => {
  const mid = [...document.querySelectorAll('.scene,.page section')].find((s) => { const b = s.getBoundingClientRect(); return b.top <= innerHeight * .455 && b.bottom > innerHeight * .455; });
  const marks = [...document.querySelectorAll('.nav a')].filter((a) => a.classList.contains('here') || a.hasAttribute('aria-current')).map((a) => a.textContent.trim());
  const lit = [...document.querySelectorAll('.nav a')].filter((a) => { const i = a.querySelector('i'); return i ? getComputedStyle(i).boxShadow !== 'none' : +getComputedStyle(a, '::after').opacity > .3; }).map((a) => a.textContent.trim());
  return { y: Math.round(scrollY), mid: mid && mid.className, marks: marks.join(), lit: lit.join(), film: document.documentElement.className };
};
(async () => {
  const browser = await chromium.launch({ args: GL });
  const odd = {};
  let n = 0;
  for (let r = 0; r < +rounds; r++) for (const cpu of [1, 6]) for (const name of ['health', 'knowledge', 'opportunity']) for (const way of ['cold', 'warm', 'from about', 'from programmes', 'hash only', 'back', 'reload']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage(), cdp = await context.newCDPSession(page);
    if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    if (way === 'cold') await page.goto(base + '#' + name);
    if (way === 'warm') { await page.goto(base); await page.goto('about:blank'); await page.goto(base + '#' + name); }
    if (way.startsWith('from')) { await page.goto(base + way.slice(5) + '/'); await wait(300); await page.locator(`.nav a[href*="#${name}"]`).first().click().catch(async () => { throw new Error('no link ' + name + ' on ' + way); }); await page.waitForURL('**/#' + name); await page.waitForLoadState('load'); }
    if (way === 'hash only') { await page.goto(base); await wait(400); await page.evaluate((n) => { location.hash = n; }, name); }
    if (way === 'back') { await page.goto(base + '#' + name); await wait(500); await page.goto(base + 'about/'); await wait(200); await page.goBack(); }
    if (way === 'reload') { await page.goto(base + '#' + name); await wait(500); await page.reload(); }
    const seen = [];
    for (const ms of [60, 400, 900]) { await wait(ms); seen.push(await page.evaluate(LOOK)); }
    n++;
    const last = seen[2], want = name[0].toUpperCase() + name.slice(1);
    if (last.mid !== 'scene ' + name || last.marks !== want || last.lit !== want) (odd[`${name}, ${way}, cpu ${cpu}`] ||= []).push(seen.map((s) => [s.y, s.mid, s.marks, s.lit].join('|')).join('  >  '));
    await context.close();
  }
  console.log(n, 'openings; odd ones:', JSON.stringify(odd, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
