/* Member accounts: choosing a password from a setup link, signing in, and editing your own profile.
   The setup link carries its key after "#t=". The key is read once, kept for this tab only, and removed from
   the address bar. Signing in sets a cookie the page cannot read; the server checks it on every request. */
(function(){
  var D = JSON.parse(document.getElementById('page-data').textContent);
  var $ = function(id){ return document.getElementById(id); };
  var state = $('state');

  function note(el, msg, tone){ el.className = 'notice' + (tone ? ' ' + tone : ''); el.textContent = msg; el.hidden = false; }
  function call(method, path, body, token){
    var h = {'Content-Type': 'application/json'};
    if(token) h.Authorization = 'Bearer ' + token;
    return fetch(D.api + path, {method: method, headers: h, cache: 'no-store', credentials: 'same-origin',
                                body: body === undefined ? undefined : JSON.stringify(body)}).then(function(r){
      var ct = r.headers.get('Content-Type') || '';
      if(ct.indexOf('application/json') < 0) throw new Error('no-server');
      return r.json().then(function(j){ return {code: r.status, j: j}; });
    });
  }
  function offline(){ note(state, 'This page is not available on this copy of the site. The site server is not running here.', 'warn'); }

  function clearErrors(form, summary){
    summary.hidden = true; summary.textContent = '';
    [].forEach.call(form.querySelectorAll('[data-error-for]'), function(e){ e.hidden = true; e.textContent = ''; });
    [].forEach.call(form.querySelectorAll('[aria-invalid]'), function(e){ e.removeAttribute('aria-invalid'); });
  }
  function showErrors(form, summary, j){
    var fields = j.fields || {}, names = Object.keys(fields);
    names.forEach(function(n){
      var e = form.querySelector('[data-error-for="' + n + '"]'); if(e){ e.textContent = fields[n]; e.hidden = false; }
      var c = form.elements[n]; if(c && c.setAttribute) c.setAttribute('aria-invalid', 'true');
    });
    summary.textContent = j.error || 'Something went wrong. Nothing was changed.';
    summary.hidden = false; summary.focus();
  }
  function busy(form, on){ [].forEach.call(form.querySelectorAll('button'), function(b){ b.disabled = on; }); }

  // ------------------------------------------------------------------ choose a password (setup link)
  if(D.page === 'setup'){
    var KEY = 'altiora-setup', token = '', form = $('setup'), summary = $('summary');
    var m = /[#&]t=([A-Za-z0-9_-]{20,200})/.exec(location.hash);
    try {
      if(m){ token = m[1]; sessionStorage.setItem(KEY, token); history.replaceState(null, '', location.pathname); }
      else token = sessionStorage.getItem(KEY) || '';
    } catch(e) { if(m) token = m[1]; }
    if(!token){ note(state, 'This page opens only from the setup link the team sent you. Open that link again, exactly as it is.', 'warn'); return; }
    call('GET', 'setup', undefined, token).then(function(r){
      if(r.code !== 200){ note(state, r.j.error, 'bad'); return; }
      $('username').textContent = r.j.username; state.hidden = true; form.hidden = false;
    }).catch(offline);
    form.addEventListener('submit', function(e){
      e.preventDefault(); clearErrors(form, summary);
      var pw = form.elements.password.value;
      if(pw !== form.elements.repeat.value){ showErrors(form, summary, {error: 'The two passwords are not the same.', fields: {repeat: 'Type the same password twice.'}}); return; }
      busy(form, true);
      call('POST', 'setup', {password: pw}, token).then(function(r){
        if(r.code === 200){ try { sessionStorage.removeItem(KEY); } catch(e) {} form.hidden = true; $('done').hidden = false; $('done').focus(); return; }
        showErrors(form, summary, r.j);
      }).catch(function(){ showErrors(form, summary, {error: 'The connection failed. Nothing was saved. Try again.'}); })
        .then(function(){ busy(form, false); });
    });
    return;
  }

  // ------------------------------------------------------------------ sign in and your profile
  var signin = $('signin'), me = $('me'), profile = $('profile'), current = null;

  function showSignIn(){ me.hidden = true; signin.hidden = false; state.hidden = true; }
  function load(){
    call('GET', 'me').then(function(r){
      if(r.code === 401){ showSignIn(); return; }
      if(r.code !== 200){ note(state, r.j.error, 'bad'); return; }
      current = r.j; fill(r.j); signin.hidden = true; me.hidden = false; state.hidden = true;
    }).catch(offline);
  }
  function fill(x){
    var p = x.profile || {}, f = profile.elements, c = p.contact || {}, em = c.email || {}, links = c.links || [];
    f.name.value = p.name || ''; f.statement.value = p.statement || ''; f.bio.value = p.bio || '';
    [].forEach.call(profile.querySelectorAll('[name=activity]'), function(el, i){ el.value = (p.activities || [])[i] || ''; });
    f.email.value = em.value || ''; f.email_mine.checked = !!em.value; f.email_show.checked = !!em.show;
    var rows = profile.querySelectorAll('.link-row');
    [].forEach.call(rows, function(row, i){
      row.querySelector('[name=link]').value = (links[i] || {}).url || '';
      row.querySelector('[name=link_show]').checked = !!(links[i] || {}).show;
    });
    $('consent-field').hidden = !!p.consent_recorded_on;
    $('two-step-needed').hidden = !x.needs_two_step;
    $('editor-link').hidden = ['editor', 'admin'].indexOf(x.account.role) < 0;
    if($('admin-link')) $('admin-link').hidden = ['editor', 'admin'].indexOf(x.account.role) < 0;
    var on = x.account.totp_on;
    $('two-step-state').textContent = on ? 'Two-step sign-in is on. You type a code from your authenticator app each time you sign in.'
      : 'Two-step sign-in is off. Turning it on means a stolen password alone cannot open your account.';
    $('two-step-start').hidden = on;
    if(x.waiting_for_review) note($('profile-done'), 'An editor is checking your last change. Your profile shows the earlier version until then.', 'warn');
  }

  signin.addEventListener('submit', function(e){
    e.preventDefault();
    var s = $('signin-summary'); clearErrors(signin, s); busy(signin, true);
    var body = {username: signin.elements.username.value.trim(), password: signin.elements.password.value};
    if(!$('code-field').hidden) body.code = signin.elements.code.value.trim();
    call('POST', 'sign-in', body).then(function(r){
      if(r.code === 200){ signin.elements.password.value = ''; signin.elements.code.value = ''; $('code-field').hidden = true; load(); return; }
      if(r.j.needs_code){ $('code-field').hidden = false; signin.elements.code.focus(); }
      showErrors(signin, s, r.j);
    }).catch(function(){ showErrors(signin, s, {error: 'The connection failed. Try again.'}); })
      .then(function(){ busy(signin, false); });
  });

  profile.addEventListener('submit', function(e){
    e.preventDefault();
    var s = $('profile-summary'), done = $('profile-done'), f = profile.elements; clearErrors(profile, s); done.hidden = true;
    var links = [].map.call(profile.querySelectorAll('.link-row'), function(row){
      return {url: row.querySelector('[name=link]').value.trim(), show: row.querySelector('[name=link_show]').checked};
    }).filter(function(l){ return l.url; });
    var values = {name: f.name.value, statement: f.statement.value, bio: f.bio.value,
      activities: [].map.call(profile.querySelectorAll('[name=activity]'), function(el){ return el.value.trim(); }).filter(Boolean),
      contact: {email: {value: f.email.value.trim(), mine: f.email_mine.checked, show: f.email_show.checked}, links: links}};
    busy(profile, true);
    call('POST', 'profile', {values: values, consent: f.consent.checked}).then(function(r){
      if(r.code === 200){ note(done, r.j.message, r.j.live ? 'ok' : 'warn'); done.focus(); if(r.j.live) $('consent-field').hidden = true; return; }
      if(r.code === 401){ showSignIn(); return; }
      showErrors(profile, s, r.j);
    }).catch(function(){ showErrors(profile, s, {error: 'The connection failed. Nothing was saved. Try again.'}); })
      .then(function(){ busy(profile, false); });
  });

  var pic = $('picture');
  pic.addEventListener('submit', function(e){
    e.preventDefault();
    var done = $('picture-done'), ed = window.AltioraAvatar && window.AltioraAvatar.all().photo;
    if(!ed){ note(done, 'The picture editor did not load. Reload the page and try again.', 'bad'); return; }
    if(ed.error){ note(done, ed.error, 'bad'); return; }
    busy(pic, true);
    ed.export().then(function(p){
      if(!p){ note(done, 'Choose a picture first.', 'warn'); return null; }
      return call('POST', 'photo', p).then(function(r){
        if(r.code === 200){ note(done, r.j.message, 'ok'); done.focus(); return; }
        if(r.code === 401){ showSignIn(); return; }
        note(done, r.j.error || 'The picture could not be sent.', 'bad');
      });
    }).catch(function(){ note(done, 'The connection failed. Nothing was sent. Try again.', 'bad'); })
      .then(function(){ busy(pic, false); });
  });

  var pwf = $('password');
  pwf.addEventListener('submit', function(e){
    e.preventDefault();
    var s = $('password-summary'), done = $('password-done'); clearErrors(pwf, s); done.hidden = true; busy(pwf, true);
    call('POST', 'password', {current: pwf.elements.current.value, 'new': pwf.elements['new'].value}).then(function(r){
      if(r.code === 200){ pwf.reset(); note(done, r.j.message, 'ok'); done.focus(); return; }
      showErrors(pwf, s, r.j);
    }).catch(function(){ showErrors(pwf, s, {error: 'The connection failed. Nothing was changed.'}); })
      .then(function(){ busy(pwf, false); });
  });

  var msg = $('two-step-msg');
  $('two-step-start').addEventListener('click', function(){
    call('POST', 'two-step/start', {}).then(function(r){
      if(r.code !== 200){ note(msg, r.j.error, 'bad'); return; }
      $('two-step-key').textContent = r.j.secret.replace(/(.{4})/g, '$1 ').trim();
      $('two-step-setup').hidden = false; $('two-step-start').hidden = true; $('a-totp').focus();
    }).catch(function(){ note(msg, 'The connection failed. Try again.', 'bad'); });
  });
  $('two-step-confirm').addEventListener('click', function(){
    call('POST', 'two-step/confirm', {code: $('a-totp').value.trim()}).then(function(r){
      if(r.code !== 200){ note(msg, r.j.error, 'bad'); return; }
      $('two-step-setup').hidden = true; note(msg, r.j.message, 'ok'); load();
    }).catch(function(){ note(msg, 'The connection failed. Try again.', 'bad'); });
  });
  $('sign-out').addEventListener('click', function(){
    call('POST', 'sign-out', {}).then(showSignIn, showSignIn);
  });

  load();
})();
