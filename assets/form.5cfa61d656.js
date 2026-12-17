/* Any form described in content/forms/. The link carries its key after "#t=". The key is read
   once, kept for this tab only, and removed from the address bar so it is not shared by accident. */
(function(){
  var D = JSON.parse(document.getElementById('page-data').textContent), form = document.getElementById('the-form');
  var state = document.getElementById('form-state'), done = document.getElementById('form-done'), summary = document.getElementById('error-summary');
  var KEY = 'altiora-form-' + D.form.id, token = '', started = '';
  function keep(k, v){ try { if(v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch(e) {} }
  function kept(k){ try { return sessionStorage.getItem(k) || ''; } catch(e) { return ''; } }
  var m = /[#&]t=([A-Za-z0-9_-]{20,200})/.exec(location.hash);
  if(m){ token = m[1]; keep(KEY, token); try { history.replaceState(null, '', location.pathname + location.search); } catch(e) {} }
  else token = kept(KEY);

  function show(msg, tone){ state.className = 'notice' + (tone ? ' ' + tone : ''); state.innerHTML = ''; state.appendChild(msg instanceof Node ? msg : document.createTextNode(msg)); state.hidden = false; }
  function headers(){ var h = {'Content-Type': 'application/json'}; if(token) h.Authorization = 'Bearer ' + token; return h; }

  if(D.form.mode !== 'public' && !token){
    show('This form opens only from the link the team gave you. Open that link again, exactly as it is. If you no longer have it, ask the team for the current one.', 'warn');
    return;
  }
  fetch(D.api, {headers: headers(), cache: 'no-store'}).then(function(r){
    var ct = r.headers.get('Content-Type') || '';
    if(ct.indexOf('application/json') < 0) throw new Error('no-server');
    return r.json().then(function(j){ return [r.status, j]; });
  }).then(function(x){
    var code = x[0], j = x[1];
    if(code !== 200){ if(j.reason) keep(KEY, ''); show(j.error || 'This form cannot be opened right now.', 'bad'); return; }
    started = j.started;
    if(j.current) fill(j.current);
    if(j.expires){
      var exp = new Date(j.expires);
      state.className = 'notice'; state.textContent = 'This link works until ' + exp.toLocaleDateString(undefined, {day:'numeric', month:'long', year:'numeric'}) + '.';
    } else state.hidden = true;
    form.hidden = false;
    counters();
  }).catch(function(){
    show('This form is not available on this copy of the site yet. The form server is not running here, so nothing you type could be sent. Please try again later, or contact the team.', 'warn');
  });

  function fill(cur){
    ['name', 'statement', 'bio'].forEach(function(k){ if(form.elements[k] && cur[k]) form.elements[k].value = cur[k]; });
    var c = form.querySelector('[data-current]');
    if(c && cur.has_photo){ c.textContent = 'You already have a picture on the site. Add a new one only if you want to change it.'; c.hidden = false; }
  }

  function counters(){
    [].forEach.call(form.querySelectorAll('[data-counter-for]'), function(p){
      var el = form.elements[p.getAttribute('data-counter-for')], mx = +el.getAttribute('maxlength');
      function upd(){ var left = mx - el.value.length; p.textContent = left < 0 ? (-left) + ' characters over' : left + ' characters left'; }
      el.addEventListener('input', upd); upd();
    });
  }

  function clearErrors(){
    summary.hidden = true; summary.innerHTML = ''; summary.className = 'notice bad';
    [].forEach.call(form.querySelectorAll('[data-error-for]'), function(e){ e.hidden = true; e.textContent = ''; });
    [].forEach.call(form.querySelectorAll('[aria-invalid]'), function(e){ e.removeAttribute('aria-invalid'); });
  }
  function showErrors(errs){
    var names = Object.keys(errs); if(!names.length) return;
    var h = document.createElement('p'); h.innerHTML = '<b>Please check ' + (names.length === 1 ? 'one answer' : names.length + ' answers') + ':</b>';
    var ul = document.createElement('ul');
    names.forEach(function(n){
      var e = form.querySelector('[data-error-for="' + n + '"]'); if(e){ e.textContent = errs[n]; e.hidden = false; }
      var ctl = form.querySelector('[name="' + n + '"]') || form.querySelector('[data-image="' + n + '"] input[type=file]');
      if(ctl) ctl.setAttribute('aria-invalid', 'true');
      var li = document.createElement('li'), a = document.createElement('a');
      a.href = '#' + (ctl && ctl.id ? ctl.id : ''); a.textContent = labelOf(n) + ': ' + errs[n];
      a.addEventListener('click', function(ev){ ev.preventDefault(); var t = form.querySelector('[data-image="' + n + '"] [data-crop]:not([hidden])') || ctl; if(t) t.focus(); });
      li.appendChild(a); ul.appendChild(li);
    });
    summary.appendChild(h); summary.appendChild(ul); summary.hidden = false; summary.focus();
  }
  function labelOf(n){
    if(n === 'consent') return 'Agreement';
    var f = D.form.fields.filter(function(x){ return x.name === n; })[0]; return f ? f.label : n;
  }

  function collect(){
    var v = {}, errs = {};
    D.form.fields.forEach(function(f){
      if(f.type === 'image') return;
      if(f.type === 'checkbox') { v[f.name] = !!form.elements[f.name].checked; if(f.required && !v[f.name]) errs[f.name] = 'Please tick this box to continue.'; return; }
      var el = form.elements[f.name], val = (el.value || '').trim(); v[f.name] = val;
      if(f.required && !val) errs[f.name] = 'Please fill this in.';
      else if(f.max && val.length > f.max) errs[f.name] = 'Please keep this to ' + f.max + ' characters or fewer.';
      else if(f.min && val && val.length < f.min) errs[f.name] = 'Please write at least ' + f.min + ' characters.';
    });
    if(D.form.consent){ v.consent = !!form.elements.consent.checked; if(D.form.consent.required && !v.consent) errs.consent = 'Please confirm this to send your answers.'; }
    return [v, errs];
  }

  var busy = false, send = document.getElementById('send');
  form.addEventListener('submit', function(e){
    e.preventDefault(); if(busy) return;
    clearErrors();
    var c = collect(), values = c[0], errs = c[1];
    var editors = window.AltioraAvatar ? window.AltioraAvatar.all() : {};
    D.form.fields.forEach(function(f){ if(f.type === 'image' && editors[f.name] && editors[f.name].error) errs[f.name] = editors[f.name].error; });
    if(Object.keys(errs).length){ showErrors(errs); return; }
    busy = true; send.disabled = true; send.textContent = 'Sending\u2026';
    var pics = {}, jobs = Object.keys(editors).map(function(n){
      return editors[n].export().then(function(p){ if(p) pics[n] = p; });
    });
    Promise.all(jobs).then(function(){
      return fetch(D.api, {method: 'POST', headers: headers(), cache: 'no-store',
        body: JSON.stringify({values: values, images: pics, started: started, website: form.elements.website.value})});
    }).then(function(r){
      var ct = r.headers.get('Content-Type') || '';
      if(ct.indexOf('application/json') < 0) throw new Error('no-server');
      return r.json().then(function(j){ return [r.status, j]; });
    }).then(function(x){
      var code = x[0], j = x[1];
      if(code === 200 && j.ok){
        form.hidden = true; state.hidden = true;
        done.textContent = j.message; done.hidden = false; done.focus();
        return;
      }
      if(j.started) started = j.started;
      if(j.fields) showErrors(j.fields);
      else if(code === 429){
        var b = document.createElement('b'); b.textContent = 'Your answers are still here. ';
        summary.className = 'notice warn'; summary.appendChild(b); summary.appendChild(document.createTextNode(j.error || 'Please try again in a little while.'));
        summary.hidden = false; summary.focus();
      }
      else { summary.textContent = j.error || 'Your answers could not be sent. Please try again.'; summary.hidden = false; summary.focus(); }
    }).catch(function(){
      summary.textContent = 'Your answers could not be sent: the connection failed. Nothing was saved. Check your connection and press Send again.';
      summary.hidden = false; summary.focus();
    }).then(function(){ busy = false; send.disabled = false; send.textContent = 'Send'; });
  });
})();
