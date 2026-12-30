const pw = require('playwright'), engine = process.env.ENGINE;
if (engine && engine !== 'chromium') {
  const { open } = require('./three.js');
  pw.chromium.launch = async () => {
    const b = await open(engine), real = b.newContext.bind(b);
    b.newContext = (o = {}) => { const c = { ...o }; if (engine === 'firefox') delete c.isMobile; delete c.userAgent; return real(c); };
    return b;
  };
}
