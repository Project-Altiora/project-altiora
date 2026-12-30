const { open } = require('./three.js'), fs = require('fs');
const rnd = ((s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)) >>> 0) / 4294967296)(77);
const spikes = (w, h, fill, step = 6) => { let d = ''; for (let y = 0; y < h;) { const t = 2 + rnd() * step, l = w * (.12 + .88 * rnd() ** 1.6); d += `M${w} ${y.toFixed(1)}h1v${(t * 1.35).toFixed(1)}h-1L${(w - l).toFixed(0)} ${(y + t * .62).toFixed(1)}z`; y += t; } return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path fill="${fill}" d="${d}"/></svg>`; };
const up = (w, h, fill, step = 6) => { let d = ''; for (let x = 0; x < w;) { const t = 2 + rnd() * step, l = h * (.12 + .88 * rnd() ** 1.6); d += `M${x.toFixed(1)} ${h}v1h${(t * 1.35).toFixed(1)}v-1L${(x + t * .62).toFixed(1)} ${(h - l).toFixed(0)}z`; x += t; } return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path fill="${fill}" d="${d}"/></svg>`; };
const waves = (w, h, fill, n = 9) => { let d = ''; for (let i = 0; i < n; i++) { const y0 = h * (i / n) ** .9, most = h / n * (.35 + 1.1 * i / n); for (let x = -60 * rnd(); x < w;) { const l = 40 + rnd() * 190 * (.5 + i / n), t = most * (.5 + .7 * rnd()); d += `M${x.toFixed(0)} ${(y0 + t * .5 + 3 * rnd()).toFixed(1)}q${(l * .3).toFixed(0)} ${(-t * .62).toFixed(1)} ${(l * .55).toFixed(0)} ${(-t * .5).toFixed(1)}t${(l * .45).toFixed(0)} ${(t * .45).toFixed(1)}q${(-l * .3).toFixed(0)} ${(t * .7).toFixed(1)} ${(-l * .6).toFixed(0)} ${(t * .5).toFixed(1)}z`; x += l * (1.25 - .55 * i / n); } } d += `M0 ${h - h / n * .9}h${w}v${h}h-${w}z`; return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path fill="${fill}" d="${d}"/></svg>`; };
const upright = (w, h, fill, n = 13) => { let d = ''; const s = w / n; for (let i = 0; i < n; i++) { const t = s * (.06 + .94 * ((i + 1) / n) ** 1.35); d += `M${((i + 1) * s - t).toFixed(2)} 0h${t.toFixed(2)}v${h}h-${t.toFixed(2)}z`; } return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path fill="${fill}" d="${d}"/></svg>`; };
const flat = (w, h, fill, n = 11) => { let d = ''; const s = h / n; for (let i = 0; i < n; i++) { const t = s * (.06 + .94 * ((i + 1) / n) ** 1.35); d += `M0 ${((i + 1) * s - t).toFixed(2)}h${w}v${t.toFixed(2)}h-${w}z`; } return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path fill="${fill}" d="${d}"/></svg>`; };
const uri = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const paper = { 'global-health-literacy': '#ffd9c6', 'mental-health-wellbeing': '#ffc49c', 'financial-digital-literacy': '#cfd9fb', 'youth-innovation-entrepreneurship': '#0b0a2a' };
const top = '.prog-hero.wave .art{height:106vw!important}.prog-hero:not(.wave) .art{height:clamp(280px,94vw,620px)!important}.prog-hero .art{order:0!important}.prog-hero .text{padding-top:22px!important}';
const looks = {
  wide: { spikes: (c) => `.prog-hero .art::after{content:"";position:absolute;inset:0 -1px 0 auto;width:130px;background:${uri(spikes(130, 900, c))} 0 0/130px 900px}`, upright: (c) => `.prog-hero .art::after{content:"";position:absolute;inset:0 -1px 0 auto;width:150px;background:${uri(upright(150, 100, c))} 0 0/100% 100%}`, cream: () => `.prog-hero{background:linear-gradient(90deg,var(--head) 43.6%,var(--bg,#f6ecdc) 0)}.prog-hero .text{color:#1d155c;--ink:#1d155c}` },
  tall: { up: (c) => `${top}.prog-hero .art::after{content:"";position:absolute;inset:auto 0 -1px;height:84px;background:${uri(up(620, 84, c, 5))} 0 0/620px 84px}`, waves: (c) => `${top}.prog-hero .art::after{content:"";position:absolute;inset:auto 0 -1px;height:90px;background:${uri(waves(620, 90, c))} 0 0/620px 90px}`, hard: () => top },
};
(async () => {
  const b = await open('chromium');
  for (const [kind, w, h] of [['tall', 390, 664]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', ...(w < 700 ? { isMobile: true, hasTouch: true } : {}) }), shots = [];
    for (const [name, css] of Object.entries(looks[kind])) for (const slug of Object.keys(paper).slice(0, kind === 'wide' ? 3 : 4)) {
      const p = await ctx.newPage(); await p.goto('http://127.0.0.1:4820/programmes/' + slug + '/'); await p.addStyleTag({ content: css(paper[slug]) }); await p.waitForTimeout(1300);
      shots.push([name, (await p.screenshot()).toString('base64')]); await p.close();
    }
    const each = kind === 'wide' ? 620 : 260, cols = kind === 'wide' ? 3 : 4, sheet = await b.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 } });
    await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0">${t}</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join(''));
    await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.screenshot({ path: `passage/edge/${kind}.jpg`, fullPage: true, type: 'jpeg', quality: 88 });
  }
  await b.close();
})();
