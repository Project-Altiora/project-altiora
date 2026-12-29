const { chromium } = require('playwright'), { execSync } = require('child_process');
let features;
module.exports = async (drop = []) => {
  if (!features) {
    const b = await chromium.launch({ channel: 'chromium' });
    features = execSync('ps -eo args | grep -- "--headless" | grep -v grep | grep -v "type=" | tail -1').toString().split(' ').find((a) => a.startsWith('--disable-features=') && /PaintHolding/.test(a));
    await b.close();
  }
  return chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache', '--allow-pre-commit-input', features, ...drop], args: [features.replace('PaintHolding,', '')] });
};
