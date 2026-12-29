(function(){
  var K = window.AltioraDesk, D = K.data, $ = K.$, el = K.el, own = K.own, note = K.note, call = K.call;
  var state = $('state');
  function offline(r){ note(state, r.odd || !r.code ? 'This page is not available on this copy of the site. The site server is not running here.' : r.j.error, r.odd || !r.code ? 'warn' : 'bad'); }

  function clearErrors(form, summary){
    summary.hidden = true; summary.textContent = '';
    [].forEach.call(form.querySelectorAll('[data-error-for]'), function(e){ e.hidden = true; e.textContent = ''; });
    [].forEach.call(form.querySelectorAll('[aria-invalid]'), function(e){ e.removeAttribute('aria-invalid'); });
  }
  function showErrors(form, summary, j){
    var fields = j.fields || {};
    Object.keys(fields).forEach(function(n){
      var e = form.querySelector('[data-error-for="' + n + '"]'); if(e){ e.textContent = fields[n]; e.hidden = false; }
      var c = form.elements[n]; if(c && c.setAttribute) c.setAttribute('aria-invalid', 'true');
    });
    summary.textContent = j.error || K.ODD;
    summary.hidden = false; summary.focus();
  }
  function sending(form, p){ return K.hold(K.buttons(form), p); }

  if(D.page === 'setup'){
    var KEY = 'altiora-setup', token = '', form = $('setup'), summary = $('summary');
    var m = /[#&]t=([A-Za-z0-9_-]{20,200})/.exec(location.hash);
    try {
      if(m){ token = m[1]; sessionStorage.setItem(KEY, token); history.replaceState(null, '', location.pathname); }
      else token = sessionStorage.getItem(KEY) || '';
    } catch(e) { if(m) token = m[1]; }
    if(!token){ note(state, 'This page opens only from the setup link the team sent you. Open that link again, exactly as it is.', 'warn'); return; }
    call('GET', 'account/setup', undefined, token).then(function(r){
      if(r.code !== 200){ offline(r); return; }
      $('username').textContent = r.j.username; state.hidden = true; form.hidden = false;
    });
    form.addEventListener('submit', function(e){
      e.preventDefault(); clearErrors(form, summary);
      var pw = form.elements.password.value;
      if(pw !== form.elements.repeat.value){ showErrors(form, summary, {error: 'The two passwords are not the same.', fields: {repeat: 'Type the same password twice.'}}); return; }
      sending(form, call('POST', 'account/setup', {password: pw}, token).then(function(r){
        if(r.code !== 200){ showErrors(form, summary, r.j); return; }
        try { sessionStorage.removeItem(KEY); } catch(x) {}
        form.hidden = true; $('done').hidden = false; $('done').focus();
      }));
    });
    return;
  }

  var signin = $('signin'), me = $('me'), profile = $('profile'), current = null, typed = '';

  function showSignIn(){ me.hidden = true; signin.hidden = false; state.hidden = true; }
  function load(keep){
    return call('GET', 'account/me').then(function(r){
      if(r.code === 401){ showSignIn(); return; }
      if(r.code !== 200){ offline(r); return; }
      var same = current && current.account.id === r.j.account.id && changed();
      current = r.j; card(r.j); account(r.j);
      if(!keep && !same) fill(r.j);
      signin.hidden = true; me.hidden = false; state.hidden = true;
    });
  }
  function values(){
    var f = profile.elements, links = [].map.call(profile.querySelectorAll('.link-row'), function(row){
      return {url: row.querySelector('[name=link]').value.trim(), show: row.querySelector('[name=link_show]').checked};
    }).filter(function(l){ return l.url; });
    return {name: f.name.value, statement: f.statement.value, bio: f.bio.value,
      activities: [].map.call(profile.querySelectorAll('[name=activity]'), function(x){ return x.value.trim(); }).filter(Boolean),
      contact: {email: {value: f.email.value.trim(), mine: f.email_mine.checked, show: f.email_show.checked}, links: links}};
  }
  function changed(){ return !!typed && JSON.stringify(values()) !== typed; }
  function fill(x){
    var p = x.profile || {}, f = profile.elements, c = p.contact || {}, em = c.email || {}, links = c.links || [];
    f.name.value = p.name || ''; f.statement.value = p.statement || ''; f.bio.value = p.bio || '';
    [].forEach.call(profile.querySelectorAll('[name=activity]'), function(a, i){ a.value = (p.activities || [])[i] || ''; });
    f.email.value = em.value || ''; f.email_mine.checked = !!em.value; f.email_show.checked = !!em.show;
    [].forEach.call(profile.querySelectorAll('.link-row'), function(row, i){
      row.querySelector('[name=link]').value = (links[i] || {}).url || '';
      row.querySelector('[name=link_show]').checked = !!(links[i] || {}).show;
    });
    typed = JSON.stringify(values());
  }
  function twoStep(x){
    var on = x.account.totp_on;
    $('two-step-needed').hidden = !x.needs_two_step;
    $('two-step-state').textContent = on ? 'Two-step sign-in is on. You type a code from your authenticator app each time you sign in.'
      : 'Two-step sign-in is off. Turning it on means a stolen password alone cannot open your account.';
    $('two-step-start').hidden = on || !$('two-step-setup').hidden;
  }
  function account(x){
    var editor = ['editor', 'admin'].indexOf(x.account.role) >= 0, box = $('to-do'), list = el('ul'), todo = x.to_do || {}, mine = x.listings || {};
    $('consent-field').hidden = !!(x.profile || {}).consent_recorded_on;
    if($('two-step')) twoStep(x);
    $('editor-link').hidden = !editor;
    if($('admin-link')) $('admin-link').hidden = !editor;
    function item(n, text, href, link){ if(!n) return; var li = el('li', text + ' '), a = el('a', link); a.href = href; li.appendChild(a); list.appendChild(li); }
    if(todo.stopped) item(1, 'The site has stopped updating.', 'admin/', 'See why');
    item(todo.answers, K.plural(todo.answers, 'profile change or picture waits', 'profile changes and pictures wait') + ' for an editor.', 'editor/', "Open the Editors' queue");
    item(todo.listings, K.plural(todo.listings, 'listing waits', 'listings wait') + ' for a check.', 'editor/#listings-h', 'Open the waiting listings');
    item(todo.members, K.plural(todo.members, 'member waits', 'members wait') + ' for approval after an import.', 'admin/#members', 'Open Members');
    item(todo.left_out, K.plural(todo.left_out, 'record is', 'records are') + ' missing from the site or shown without a part.', 'admin/', 'See which');
    item(mine.taken_down, K.plural(mine.taken_down, 'listing you added came', 'listings you added came') + ' off the site because the check was due.', 'listings/', 'Open Listings');
    item(mine.left_out, K.plural(mine.left_out, 'listing you added is', 'listings you added are') + ' missing from the site or shown without a part.', 'listings/', 'Open Listings');
    box.innerHTML = ''; box.hidden = !list.children.length;
    if(list.children.length){ box.appendChild(el('b', 'Waiting for you')); box.appendChild(list); }
  }

  var PLACE = {page: 'Your card is on the Team page.', none: 'Your card is not on the site yet. Write your profile below and save it.', hidden: 'An editor has hidden your card, so nothing from it is on the site.',
    'left-out': 'Your card is not on the Team page at the moment. Ask an admin if you think it should be.', 'double': 'Another card with your name is on the Team page instead of this one. Tell an admin which one is right.'};
  function said(list){ return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]; }
  function text(v){ return Array.isArray(v) ? v.join(', ') : v || ''; }
  function by(x){ return (x.by_name ? ' by ' + x.by_name : '') + (x.at ? ' on ' + K.day(x.at) : ''); }
  function pic(which, label){
    var fig = el('figure', null, 'own-picture'), im = el('img', null, 'answer-pic'); im.width = im.height = 96; im.alt = label;
    call('GET', 'account/picture/' + which).then(function(r){ if(r.blob) im.src = URL.createObjectURL(r.blob); else fig.remove(); });
    fig.appendChild(im); fig.appendChild(el('figcaption', label, 'small')); return fig;
  }
  function card(x){
    var c = x.card, box = $('card-state'), top = el('p', PLACE[c.place] + ' ');
    box.innerHTML = '';
    if(c.place === 'page'){ var a = el('a', 'See your card'); a.href = '../team/#' + x.account.id; top.appendChild(a); }
    box.appendChild(top);
    if(c.picture || c.waiting_picture){
      var pics = el('div', null, 'own-pictures');
      if(c.picture) pics.appendChild(pic('current', c.hidden.some(function(h){ return h.part === 'picture'; }) ? 'Your picture, hidden by an editor' : 'Your picture now'));
      if(c.waiting_picture) pics.appendChild(pic('waiting', 'Waiting for an editor'));
      box.appendChild(pics);
    }
    function part(title){ var s = el('div', null, 'card-part'); s.appendChild(el('h3', title)); box.appendChild(s); return s; }
    if(c.waiting.length){
      var w = part('Waiting for an editor');
      c.waiting.forEach(function(s){
        var words = s.part !== 'picture';
        w.appendChild(el('p', (s.part === 'picture' ? 'Your new picture' : words && s.part === 'words' ? 'Your new words' : 'Your new words and picture') + ', sent ' + K.when(s.received) + '. ' + (c.place === 'page' ? 'Your card shows the earlier version until then.' : 'It appears once an editor approves it.')));
        if(!words) return;
        var d = el('details'), v = s.values; d.appendChild(el('summary', 'Read what you sent'));
        [['Name', v.name], ['Statement', v.statement], ['Introduction', v.bio], ['Activities', text(v.activities)]].forEach(function(f){
          if(f[1]){ var p = el('p', null, 'small'); p.appendChild(el('b', f[0] + ': ')); p.appendChild(own(f[1], 'span')); d.appendChild(p); }
        });
        w.appendChild(d);
      });
    }
    if(c.decisions.length){
      var dec = part('Last decision');
      c.decisions.forEach(function(d){
        var what = {picture: 'Your picture was ', words: 'Your words were '}[d.part] || 'Your words and picture were ';
        dec.appendChild(el('p', what + (d.status === 'approved' ? 'approved' : 'not published') + ' on ' + K.day(d.at) + '.'));
        if(d.reason){ var q = el('p', 'The editor wrote: '); q.appendChild(own(d.reason, 'q')); dec.appendChild(q); }
      });
    }
    if(c.card_hidden || c.hidden.length){
      var h = part('Hidden by an editor');
      if(c.card_hidden) h.appendChild(el('p', 'Your whole card was hidden' + by(c.card_hidden) + '.'));
      c.hidden.forEach(function(p){ h.appendChild(el('p', 'Your ' + p.part + ' ' + (/s$/.test(p.part) ? 'were' : 'was') + ' hidden' + by(p) + '. You can still change it here, and it stays off the site until an editor shows it again.')); });
    }
    if(c.changes.length){
      var ch = el('details', null, 'card-part'); ch.appendChild(el('summary', 'What the team changed on your card')); box.appendChild(ch);
      c.changes.forEach(function(s){
        var did = [], row = el('div', null, 'listing-row');
        if(s.words.length) did.push('changed your ' + said(s.words.map(function(f){ return f.part; })));
        if(s.hid.length) did.push('hid your ' + said(s.hid)); if(s.showed.length) did.push('showed your ' + said(s.showed) + ' again');
        if(s.card) did.push(s.card === 'hidden' ? 'hid your whole card' : 'showed your card again');
        if(s.picture_removed) did.push('removed your picture'); if(s.programmes) did.push('changed your programmes');
        row.appendChild(el('p', K.when(s.at) + ': ' + (s.by_name || 'the team') + ' ' + said(did) + '.'));
        s.words.forEach(function(f){
          [['Before', f.before], ['Now', f.after]].forEach(function(v){ var p = el('p', null, 'small' + (v[0] === 'Before' ? ' muted' : '')); p.appendChild(el('b', v[0] + ': ')); p.appendChild(own(text(v[1]) || '(empty)', 'span')); row.appendChild(p); });
        });
        ch.appendChild(row);
      });
    }
  }

  var code = $('code-field');
  signin.addEventListener('submit', function(e){
    e.preventDefault();
    var s = $('signin-summary'), body = {username: signin.elements.username.value.trim(), password: signin.elements.password.value}; clearErrors(signin, s);
    if(code && !code.hidden) body.code = signin.elements.code.value.trim();
    sending(signin, call('POST', 'account/sign-in', body).then(function(r){
      if(r.code === 200){ signin.elements.password.value = ''; if(code){ signin.elements.code.value = ''; code.hidden = true; } return load(); }
      if(code && r.j.needs_code){ code.hidden = false; signin.elements.code.focus(); }
      showErrors(signin, s, r.j);
      return null;
    }));
  });

  profile.addEventListener('submit', function(e){
    e.preventDefault();
    var s = $('profile-summary'), done = $('profile-done'), now = values(); clearErrors(profile, s); done.hidden = true;
    sending(profile, call('POST', 'account/profile', {values: now, consent: profile.elements.consent.checked, mark: current && current.card ? current.card.mark : undefined}).then(function(r){
      if(r.code !== 200){ showErrors(profile, s, r.j); return null; }
      typed = JSON.stringify(now);
      note(done, r.j.message, r.j.shown ? 'ok' : 'warn'); done.focus();
      return load(true);
    }));
  });

  $('picture').addEventListener('submit', function(e){
    e.preventDefault();
    var done = $('picture-done'), ed = window.AltioraAvatar && window.AltioraAvatar.all().photo;
    if(!ed){ note(done, 'The picture editor did not load. Reload the page and try again.', 'bad'); return; }
    if(ed.error){ note(done, ed.error, 'bad'); return; }
    sending(this, ed.export().then(function(p){
      if(!p){ note(done, 'Choose a picture first.', 'warn'); return null; }
      return call('POST', 'account/photo', p).then(function(r){
        note(done, r.code === 200 ? r.j.message : K.said(r), r.code === 200 ? 'ok' : 'bad'); done.focus();
        return r.code === 200 ? load(true) : null;
      });
    }, function(){ note(done, 'The picture could not be prepared. Choose it again.', 'bad'); }));
  });

  var pwf = $('password');
  pwf.addEventListener('submit', function(e){
    e.preventDefault();
    var s = $('password-summary'), done = $('password-done'); clearErrors(pwf, s); done.hidden = true;
    sending(pwf, call('POST', 'account/password', {current: pwf.elements.current.value, 'new': pwf.elements['new'].value}).then(function(r){
      if(r.code !== 200){ showErrors(pwf, s, r.j); return; }
      pwf.reset(); note(done, r.j.message, 'ok'); done.focus();
    }));
  });

  if($('two-step')){
    var msg = $('two-step-msg');
    $('two-step-start').addEventListener('click', function(){
      K.hold([this], call('POST', 'account/two-step/start', {}).then(function(r){
        if(r.code !== 200){ note(msg, K.said(r), 'bad'); return; }
        msg.hidden = true; $('two-step-key').textContent = r.j.secret.replace(/(.{4})/g, '$1 ').trim();
        $('two-step-setup').hidden = false; $('two-step-start').hidden = true; $('a-totp').focus();
      }));
    });
    $('two-step-confirm').addEventListener('click', function(){
      K.hold([this], call('POST', 'account/two-step/confirm', {code: $('a-totp').value.trim()}).then(function(r){
        if(r.code !== 200){ note(msg, K.said(r), 'bad'); return null; }
        $('two-step-setup').hidden = true; $('a-totp').value = ''; note(msg, r.j.message, 'ok');
        return load(true);
      }));
    });
  }
  $('sign-out').addEventListener('click', function(){
    var b = this;
    function out(){
      return call('POST', 'account/sign-out', {}).then(function(r){ if(r.code && !r.odd){ typed = ''; showSignIn(); return; } note(state, r.j.error, 'bad'); });
    }
    if(!changed()){ K.hold([b], out()); return; }
    K.ask({title: 'Your profile has changes that are not saved.', text: 'Signing out throws them away.', yes: 'Sign out', no: 'Stay signed in', place: function(p){ b.parentNode.before(p); }, run: out});
  });
  window.addEventListener('beforeunload', function(e){ if(!me.hidden && changed()){ e.preventDefault(); e.returnValue = ''; } });

  load();
})();
