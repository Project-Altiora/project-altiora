const { firefox } = require('playwright');
const B = '/tmp/claude-0/s/060437587266/scratchpad/browsers/ms-playwright/firefox-1543/firefox/firefox';
(async () => {
  const sets = [
    ['egl software', { LIBGL_ALWAYS_SOFTWARE: '1', MOZ_X11_EGL: '1', MOZ_WEBGL_FORCE_EGL: '1' }, { 'webgl.force-enabled': true, 'gfx.x11-egl.force-enabled': true, 'webgl.out-of-process': false, 'widget.dmabuf.force-enabled': false }],
    ['egl software oop', { LIBGL_ALWAYS_SOFTWARE: '1', MOZ_X11_EGL: '1', MOZ_WEBGL_FORCE_EGL: '1' }, { 'webgl.force-enabled': true, 'gfx.x11-egl.force-enabled': true }],
    ['surfaceless', { LIBGL_ALWAYS_SOFTWARE: '1', EGL_PLATFORM: 'surfaceless', MOZ_WEBGL_FORCE_EGL: '1' }, { 'webgl.force-enabled': true, 'webgl.out-of-process': false }],
  ];
  for (const [label, env, prefs] of sets) {
    try {
      const b = await firefox.launch({ executablePath: B, env: { ...process.env, ...env, MOZ_LOG: 'WebGL:5' }, firefoxUserPrefs: { 'webgl.disabled': false, 'webgl.disable-fail-if-major-performance-caveat': true, ...prefs } }), p = await b.newPage();
      p.on('console', (m) => console.log('   ', m.text().slice(0, 300)));
      await p.setContent('<canvas id=c width=64 height=64></canvas>');
      const r = await p.evaluate(() => { const c = document.getElementById('c'); let why = ''; c.addEventListener('webglcontextcreationerror', (e) => { why = e.statusMessage; }); const g = c.getContext('webgl2'); return { gl: !!g, why, r: g && g.getParameter(g.RENDERER) }; });
      console.log(label, JSON.stringify(r)); await b.close();
    } catch (e) { console.log(label, 'FAILED', String(e).slice(0, 400)); }
  }
})();
