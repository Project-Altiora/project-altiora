const fs = require('fs'), read = (f) => fs.readFileSync(__dirname + '/' + f, 'utf8');
module.exports = async (page, base, path, { css = '', script = '', options = '{}' } = {}) => {
  await page.route(/\/glass\.[0-9a-f]+\.js/, (r) => r.abort());
  await page.goto(base + path);
  await page.waitForTimeout(400);
  await page.addStyleTag({ content: read('bar.css') + css });
  await page.evaluate(() => {
    const m = document.querySelector('.menu'), s = m.querySelector('summary'), w = document.createElement('span'), p = document.createElement('span'), here = document.querySelector('.menu-box > a[aria-current="page"]'), dock = document.createElement('div');
    w.className = 'word';
    w.append(...s.childNodes);
    p.className = 'place';
    p.setAttribute('aria-hidden', 'true');
    p.textContent = here ? here.textContent : 'Project Altiora';
    s.append(p, w);
    dock.className = 'dock';
    m.replaceWith(dock);
    dock.append(m);
  });
  await page.addScriptTag({ content: ['echo', 'lens', 'glass', 'header', 'start'].map((f) => read(f + '.js')).join('\n') + `;window.went = []; window.started = startHeader(document.querySelector('header.bar'), (bar, menus) => (window.head = createHeader(bar, { menus, ...${options} })));${script}` });
};
