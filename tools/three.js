const { firefox, webkit, chromium } = require('playwright');
const B = '/tmp/claude-0/s/060437587266/scratchpad/browsers/ms-playwright';
const at = { firefox: B + '/firefox-1543/firefox/firefox', webkit: B + '/webkit-2359/pw_run.sh' };
async function open(name, options = {}) {
  if (name === 'chromium') return chromium.launch(options);
  if (name === 'firefox') return firefox.launch({ executablePath: at.firefox, env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1', MOZ_X11_EGL: '1', MOZ_WEBGL_FORCE_EGL: '1' }, firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false, 'gfx.webrender.software': true, 'webgl.disable-fail-if-major-performance-caveat': true, 'gfx.x11-egl.force-enabled': true, 'app.update.auto': false, 'app.update.enabled': false, ...JSON.parse(process.env.FF_PREFS || '{}') }, ...options });
  return webkit.launch({ executablePath: at.webkit, ...options });
}
module.exports = { open, names: ['chromium', 'firefox', 'webkit'] };
if (require.main === module) (async () => {
  for (const n of module.exports.names) {
    try {
      const b = await open(n), p = await b.newPage();
      await p.setContent('<canvas id=c width=64 height=64></canvas>');
      const r = await p.evaluate(() => { const g = document.getElementById('c').getContext('webgl2'); const e = g && g.getExtension('WEBGL_debug_renderer_info'); return { ua: navigator.userAgent, gl: !!g, r: g && (e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)), bf: CSS.supports('backdrop-filter', 'blur(2px)') || CSS.supports('-webkit-backdrop-filter', 'blur(2px)'), bfurl: CSS.supports('backdrop-filter', 'url(#a)'), vt: 'startViewTransition' in document, xvt: CSS.supports('view-transition-name', 'a'), nav: 'navigation' in window, sda: CSS.supports('animation-timeline', 'scroll()'), lin: CSS.supports('transition-timing-function', 'linear(0, 1)'), ogl: 'OffscreenCanvas' in window }; });
      console.log(n, b.version(), JSON.stringify(r)); await b.close();
    } catch (e) { console.log(n, 'FAILED', String(e).slice(0, 1500)); }
  }
})();
