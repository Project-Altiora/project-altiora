const three = require('./three.js');
(async () => { for (const e of ['webkit', 'chromium', 'firefox']) { const b = await three.open(e), p = await b.newPage();
  await p.setContent('<main id=main><input name=q form=filters><form id=filters><input name=a></form></main>');
  console.log(e, await p.evaluate(async () => { const f = () => { const x = document.getElementById('filters'); return [!!x.q, x.elements.length, document.querySelector('[name=q]').form === x]; }, m = document.getElementById('main'), out = [f()];
    m.remove(); document.body.append(m); out.push(f()); const d = document.createDocumentFragment(); d.append(m); out.push(['parked', !!m.querySelector('form').q]); document.body.append(d); out.push(f());
    const box = document.createElement('div'); box.append(...m.childNodes); m.append(...box.childNodes); out.push(f()); await 0; m.replaceWith(m.cloneNode(true)); out.push(f()); return JSON.stringify(out); }));
  await b.close(); } })();
