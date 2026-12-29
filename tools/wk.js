const { webkit } = require('playwright');
(async () => {
  const b = await webkit.launch({ executablePath: '/tmp/claude-0/s/060437587266/scratchpad/browsers/ms-playwright/webkit-2359/pw_run.sh', timeout: 60000, env: { ...process.env, ...(process.argv[2] ? JSON.parse(process.argv[2]) : {}) } });
  const p = await b.newPage();
  await p.setContent('<h1>hi</h1>');
  console.log(await p.evaluate(() => navigator.userAgent));
  await b.close();
})().catch((e) => { console.log(String(e).slice(0, 600)); process.exit(1); });
