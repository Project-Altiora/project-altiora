(function(){
  var D = JSON.parse(document.getElementById('page-data').textContent), API = D.root || D.api;
  var OFFLINE = 'The connection failed. Nothing was saved. Try again.';
  var ODD = 'The site sent an answer this page could not read. Reload the page to see whether your change was saved.';
  var signedIn = false, turn = 0, who = null, asking = null;
  function $(id){ return document.getElementById(id); }
  function el(tag, text, cls){ var e = document.createElement(tag); if(text != null) e.textContent = text; if(cls) e.className = cls; return e; }
  function own(text, tag){
    if(tag === 'li'){ var li = el('li'); li.appendChild(own(text, 'bdi')); return li; }
    var e = el(tag || 'b', text); e.dir = 'auto'; return e;
  }
  function note(box, text, tone){ box.className = 'notice' + (tone ? ' ' + tone : ''); box.textContent = text; box.hidden = false; }
  function when(iso){ return iso ? new Date(iso).toLocaleString('en-GB', {day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC'}) + ' UTC' : ''; }
  function day(iso){ return iso ? new Date(iso.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}) : ''; }
  function digits(s){ return String(s == null ? '' : s).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, function(c){ return String.fromCharCode(48 + (c.charCodeAt(0) & 15)); }); }
  function plural(n, one, many){ return n + ' ' + (n === 1 ? one : many || one + 's'); }

  function send(method, path, body, token){
    var heads = {'Content-Type': 'application/json'}; if(token) heads.Authorization = 'Bearer ' + token;
    return fetch(API + path, {method: method, cache: 'no-store', credentials: 'same-origin', headers: heads, body: body === undefined ? undefined : JSON.stringify(body)}).then(function(r){
      var type = r.headers.get('Content-Type') || '';
      if(r.ok && /^(image\/|text\/csv)/.test(type)) return r.blob().then(function(b){ return {code: r.status, blob: b, j: {}}; });
      if(type.indexOf('application/json') < 0) return {code: r.ok ? 502 : r.status, j: {error: ODD}, odd: true};
      return r.json().then(function(j){ return {code: r.status, j: j}; }, function(){ return {code: 502, j: {error: ODD}, odd: true}; });
    }, function(){ return {code: 0, j: {error: OFFLINE}}; });
  }
  function call(method, path, body, token){
    var mine = path === 'account/sign-out' ? ++turn : turn;
    return send(method, path, body, token).then(function(r){
      if(mine !== turn) return r;
      if(r.code === 401 && signedIn && path !== 'account/sign-in') return again().then(function(ok){ return ok ? send(method, path, body, token) : r; });
      if(r.code >= 200 && r.code < 300){
        if(path === 'account/sign-out') signedIn = false;
        else if(!token) signedIn = true;
        if(path === 'account/me' && r.j.account) who = r.j.account.id;
      }
      return r;
    });
  }
  function again(){
    if(asking) return asking;
    var box = el('dialog', null, 'desk-dialog'), f = el('form', null, 'form-card'), h = el('h2', 'Sign in again'), back = document.activeElement;
    var err = el('p', '', 'notice bad'), code = null, go = el('button', 'Sign in', 'btn solid'), no = el('button', 'Not now', 'btn');
    function field(id, label, type, fill){
      var w = el('div', null, 'field'), l = el('label', label), i = el('input'); l.htmlFor = i.id = 'again-' + id; i.type = type; i.autocomplete = fill; w.appendChild(l); w.appendChild(i); return [w, i];
    }
    h.id = 'again-h'; box.setAttribute('aria-labelledby', h.id); f.noValidate = true; err.hidden = true; err.tabIndex = -1; go.type = 'submit'; no.type = 'button';
    var name = field('user', 'Username', 'text', 'username'), pass = field('pass', 'Password', 'password', 'current-password');
    if(who) name[1].value = who;
    [h, el('p', 'You were signed out. What you typed is still on this page. Sign in and it will be sent.'), err, name[0], pass[0]].forEach(function(x){ f.appendChild(x); });
    window.AltioraPassword(pass[1]);
    var row = el('div', null, 'btns'); row.appendChild(go); row.appendChild(no); f.appendChild(row); box.appendChild(f); document.body.appendChild(box);
    asking = new Promise(function(done){
      function close(ok){ asking = null; box.close(); box.remove(); if(back && back.isConnected) back.focus(); done(ok); }
      function wrong(text){ err.textContent = text; err.hidden = false; err.focus(); }
      no.onclick = function(){ close(false); };
      box.addEventListener('cancel', function(e){ e.preventDefault(); close(false); });
      f.addEventListener('submit', function(e){
        e.preventDefault(); if(go.disabled) return;
        var user = digits(name[1].value).trim().toLowerCase(), body = {username: user, password: pass[1].value};
        if(who && user !== who){ wrong('This page was opened by ' + who + '. Sign in as ' + who + ', or press Not now and reload the page.'); return; }
        if(code) body.code = code[1].value.trim();
        go.disabled = true;
        send('POST', 'account/sign-in', body).then(function(r){
          go.disabled = false;
          if(r.code === 200){ close(true); return; }
          if(r.j.needs_code && !code){ code = field('code', 'Six-digit code from your authenticator app', 'text', 'one-time-code'); code[1].inputMode = 'numeric'; f.insertBefore(code[0], row); err.hidden = true; code[1].focus(); return; }
          wrong(r.j.error || ODD);
        });
      });
    });
    box.showModal(); (who ? pass : name)[1].focus();
    return asking;
  }

  function hold(list, p){
    var back = document.activeElement, was = list.filter(function(b){ return !b.disabled; });
    was.forEach(function(b){ b.disabled = true; });
    function free(){ was.forEach(function(b){ b.disabled = false; }); if(back && back.isConnected && was.indexOf(back) >= 0 && document.activeElement === document.body) back.focus(); }
    return p.then(function(x){ free(); return x; }, function(e){ free(); throw e; });
  }
  function button(text, fn, cls, about){
    var b = el('button', text, 'btn small' + (cls ? ' ' + cls : '')); b.type = 'button';
    if(about) b.setAttribute('aria-describedby', about);
    b.addEventListener('click', function(e){ if(b.disabled) return; var p = fn.call(b, e); if(p && p.then) hold([b], p); });
    return b;
  }
  function buttons(form){ return [].slice.call(form.querySelectorAll('button')); }

  var asked = 0;
  function ask(o){
    var n = 'ask-' + (++asked), panel = el('div', null, 'notice warn desk-ask'), q = el('p'), row = el('div', null, 'btns'), err = el('p', '', 'field-error'), why = null, back = document.activeElement;
    panel.setAttribute('data-confirm', ''); panel.setAttribute('role', 'group'); panel.setAttribute('aria-labelledby', n); q.id = n; q.tabIndex = -1;
    q.appendChild(el('b', o.title)); if(o.text) q.appendChild(document.createTextNode(' ' + o.text));
    err.hidden = true; err.setAttribute('role', 'alert'); panel.appendChild(q);
    if(o.list){ var ul = el('ul'); o.list.forEach(function(x){ ul.appendChild(own(x, 'li')); }); panel.appendChild(ul); }
    if(o.reason){
      var box = el('div', null, 'field'), lab = el('label', o.reason.label); why = el('input'); why.type = 'text'; why.dir = 'auto'; why.autocomplete = 'off'; why.maxLength = 200;
      lab.htmlFor = why.id = n + '-why'; if(!o.reason.needed) lab.appendChild(el('small', ' Optional')); box.appendChild(lab); box.appendChild(why); panel.appendChild(box);
    }
    function wrong(text){ err.textContent = text; err.hidden = false; }
    function close(focus){ panel.remove(); (o.hide || []).forEach(function(x){ x.hidden = false; }); if(focus && back && back.isConnected) back.focus(); }
    var yes = button(o.yes, function(e){
      if(e && e.detail > 1) return null;
      var text = why ? why.value.trim() : '';
      if(o.reason && o.reason.needed && !text){ wrong('Write a reason first.'); why.focus(); return null; }
      err.hidden = true;
      return Promise.resolve(o.run(text)).then(function(r){
        if(r && r.code !== 200){ wrong(said(r)); return; }
        close(false); if(o.done) o.done(r);
      });
    }, 'solid');
    row.appendChild(button(o.no || 'Cancel', function(){ close(true); })); row.appendChild(yes);
    panel.appendChild(err); panel.appendChild(row);
    panel.addEventListener('keydown', function(e){ if(e.key === 'Escape'){ e.preventDefault(); close(true); } });
    (o.hide || []).forEach(function(x){ x.hidden = true; });
    o.place(panel); q.focus();
    return panel;
  }
  function sync(box, items, make, empty){
    var had = {}, at = null;
    [].slice.call(box.children).forEach(function(x){ if(x.deskKey) had[x.deskKey] = x; else x.remove(); });
    items.forEach(function(x){
      var key = JSON.stringify(x), row = had[key]; delete had[key];
      if(!row){ row = make(x); row.deskKey = key; }
      if((at ? at.nextSibling : box.firstChild) !== row) box.insertBefore(row, at ? at.nextSibling : box.firstChild);
      at = row;
    });
    Object.keys(had).forEach(function(k){ had[k].remove(); });
    if(!items.length) box.appendChild(el('p', empty, 'muted'));
  }
  function said(r){ var j = r.j || {}; return (j.error || j.message || ODD) + (j.problems && j.problems.length ? ' ' + j.problems.join(' ') : ''); }
  function signInFirst(state, href){ state.className = 'notice warn'; state.hidden = false; state.innerHTML = 'Please <a href="' + href + '">sign in</a> first.'; }

  var ORDER = new Intl.DateTimeFormat().formatToParts(new Date()).map(function(p){ return p.type; }).filter(function(t){ return ['day', 'month', 'year'].indexOf(t) > -1; });
  function two(s){ return s.length < 2 ? '0' + s : s; }
  function fits(kind, value){ var i = el('input'); i.type = kind; i.value = value; return i.value === value ? value : ''; }
  function typedValue(kind, text, left){
    var t = digits(text).trim(), p = t.split(/\D+/), found = '';
    if(kind === 'time'){
      if(/^\d{4}$/.test(t)) p = [t.slice(0, 2), t.slice(2)];
      return p.length === 2 && p[1].length === 2 && (p[0].length === 2 || left) ? fits(kind, two(p[0]) + ':' + p[1]) : '';
    }
    [ORDER, ['year', 'month', 'day'], ['day', 'month', 'year']].some(function(order){
      var d = {}, at = 0, last = order[2];
      if(/^\d{8}$/.test(t)) order.forEach(function(k){ var n = k === 'year' ? 4 : 2; d[k] = t.substr(at, n); at += n; });
      else if(p.length === 3) order.forEach(function(k, i){ d[k] = p[i]; });
      if(!/^(19|20|21)\d\d$/.test(d.year) || (d[last].length < 2 && !left)) return false;
      return (found = fits(kind, d.year + '-' + two(d.month) + '-' + two(d.day)));
    });
    return found;
  }
  function typeInstead(i, first){
    var kind = i.type, before = i.value, most = i.maxLength, was = i.getAttribute('aria-describedby');
    var like = kind === 'time' ? '23:59' : ORDER.map(function(k){ return {day: '31', month: '01', year: '2027'}[k]; }).join('/') + ' (' + ORDER.join(', ') + ')';
    var tip = el('p', 'Type it like this: ' + like + '.', 'small muted');
    function done(value){
      i.removeEventListener('input', look); i.removeEventListener('blur', leave); tip.remove();
      if(was) i.setAttribute('aria-describedby', was); else i.removeAttribute('aria-describedby');
      if(most < 0) i.removeAttribute('maxlength');
      i.type = kind; i.value = value;
      ['input', 'change'].forEach(function(n){ i.dispatchEvent(new Event(n, {bubbles: true})); });
    }
    function look(){ var v = typedValue(kind, i.value); if(v) done(v); }
    function leave(){ var v = i.value.trim() ? typedValue(kind, i.value, true) : before; if(v || !i.value.trim()) done(v); }
    tip.id = (i.id || 'typed') + '-as-text'; tip.setAttribute('role', 'status');
    i.type = 'text'; i.inputMode = 'numeric'; i.maxLength = 10; i.value = first;
    i.setAttribute('aria-describedby', (was ? was + ' ' : '') + tip.id); i.parentNode.insertBefore(tip, i.nextSibling);
    i.focus(); i.setSelectionRange(1, 1);
    i.addEventListener('input', look); i.addEventListener('blur', leave);
  }
  document.addEventListener('keydown', function(e){
    var i = e.target;
    if(e.ctrlKey || e.metaKey || e.altKey || !/^[\u0660-\u0669\u06F0-\u06F9]$/.test(e.key) || i.tagName !== 'INPUT' || (i.type !== 'date' && i.type !== 'time') || i.readOnly) return;
    e.preventDefault(); typeInstead(i, e.key);
  });

  window.AltioraDesk = {data: D, digits: digits, $: $, el: el, own: own, note: note, when: when, day: day, plural: plural, call: call, hold: hold, button: button, buttons: buttons,
    ask: ask, sync: sync, said: said, signInFirst: signInFirst, OFFLINE: OFFLINE, ODD: ODD};
})();
