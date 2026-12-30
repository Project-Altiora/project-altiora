(function(){
  var K = window.AltioraDesk, D = K.data, $ = K.$, el = K.el, note = K.note, button = K.button;
  var state = $('state'), msgBox = $('msg'), me = null, roster = null;
  function msg(text, bad){ note(msgBox, text, bad ? 'bad' : 'ok'); }
  function call(method, path, body){
    return K.call(method, path, body).then(function(r){
      if(method === 'POST') siteState();
      if(r.code >= 200 && r.code < 300) return r.blob || r.j;
      var e = new Error(r.j.error || r.j.message || K.ODD); e.code = r.code; e.body = r.j; throw e;
    });
  }
  function isAdmin(){ return me && me.role === 'admin'; }
  function when(iso){ return new Date(iso).toLocaleString('en-GB', {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'}); }
  function siteState(){
    return call('GET', 'manage/site').then(function(j){
      var out = $('site-left-out'), box = $('site-stopped');
      out.innerHTML = ''; out.hidden = !j.left_out.length;
      if(j.left_out.length){
        out.appendChild(el('b', 'Some records are missing from the site, or shown without a part.'));
        out.appendChild(el('p', 'They hold something the pages cannot show. Everything else is up to date:'));
        var rows = el('ul'); j.left_out.forEach(function(x){ rows.appendChild(el('li', x.record + ': ' + x.why)); }); out.appendChild(rows);
      }
      box.innerHTML = ''; box.hidden = j.updating;
      if(j.updating) return;
      box.appendChild(el('b', 'The site has stopped updating.'));
      box.appendChild(el('p', 'Since ' + when(j.stopped_since) + ' the website could not be rebuilt, so visitors see it as it was before. Changes are saved and will appear once this is fixed:'));
      var list = el('ul'); j.problems.forEach(function(p){ list.appendChild(el('li', p)); }); box.appendChild(list);
    }).catch(function(){});
  }

  function start(){
    call('GET', 'account/me').then(function(j){
      me = j.account;
      if(['editor', 'admin'].indexOf(me.role) < 0){ note(state, 'Only editors and admins can use the admin area.', 'warn'); return; }
      if(j.needs_two_step){ state.className = 'notice warn'; state.innerHTML = 'Turn on two-step sign-in on <a href="../">Your account</a> first. Editors and admins need it.'; return; }
      state.hidden = true; $('area').hidden = false;
      if(window.AltioraAllListings) window.AltioraAllListings.load();
      $('add-member').hidden = $('team').hidden = document.querySelector('.admin-tabs [href="#team"]').hidden = !isAdmin();
      if(D.input){ $('input').hidden = false; $('google-field').hidden = !isAdmin(); }
      if(D.stats){ $('stats').hidden = false; stats(); }
      $('import-files').hidden = !isAdmin();
      if(!isAdmin()) $('files').querySelector('p').textContent = 'An admin can bring the listing files into the database here.';
      accounts.me = me.id;
      siteState(); loadRoster(); answers(); window.AltioraSite.settings();
      if(isAdmin()){ pending(); window.AltioraAccounts.suggestFor($('add-member')); window.AltioraSite.start(siteState); }
    }).catch(function(e){
      if(e.code === 401){ state.className = 'notice warn'; state.innerHTML = 'Please <a href="../">sign in</a> first.'; return; }
      note(state, 'This page is not available on this copy of the site.', 'warn');
    });
  }

  function progTitle(key){ var p = (roster.programmes || []).filter(function(x){ return x.key === key; })[0]; return p ? p.title : key; }
  function loadCards(){ return call('GET', 'manage/roster').then(function(j){ roster = j; drawRoster(); }).catch(function(e){ msg(e.message, true); }); }
  function loadRoster(){
    if(isAdmin() && !teamChanged) loadTeam();
    return loadCards();
  }
  function yes(v){ return v ? 'Yes' : 'No'; }
  function drawRoster(){
    var t = $('roster'); while(t.rows.length) t.deleteRow(0);
    [].forEach.call(t.querySelectorAll('thead,tbody'), function(x){ x.remove(); });
    var hr = t.createTHead().insertRow();
    ['Name', 'Programmes', 'Profile', 'Picture', 'Account', 'Setup link'].concat(D.two_step ? ['Two-step'] : [], ['Next step', '']).forEach(function(x){ var th = el('th', x); th.scope = 'col'; if(!x) th.appendChild(el('span', 'Actions', 'sr-only')); hr.appendChild(th); });
    var tb = t.createTBody();
    roster.cards.forEach(function(c){
      var r = tb.insertRow(), name = el('th', c.name); name.scope = 'row'; name.dir = 'auto'; r.appendChild(name);
      var works = r.insertCell();
      works.textContent = c.focus.length ? c.focus.map(function(f){ return progTitle(f.programme); }).filter(function(v, i, a){ return a.indexOf(v) === i; }).join(', ') : c.no_programme ? '' : 'None';
      if(c.no_programme) works.appendChild(el('span', 'No programme yet', 'badge warn'));
      r.insertCell().textContent = yes(c.profile);
      r.insertCell().textContent = yes(c.picture);
      r.insertCell().textContent = !c.account ? 'None' : c.account.status !== 'active' ? 'Suspended' : (c.account.role === 'member' ? 'Active' : 'Active, ' + c.account.role) + (c.account.has_password ? '' : ', no password yet') + (c.locked_until ? ', sign-in locked' : '');
      r.insertCell().textContent = c.account ? c.link_text : '';
      if(D.two_step) r.insertCell().textContent = c.account ? yes(c.two_step) : '';
      r.insertCell().textContent = c.next_text;
      var cell = r.insertCell(), box = el('div', null, 'btns'); box.style.marginTop = '0';
      var edit = button('Edit the card', function(){ return window.AltioraMember.open(c.id, $('card-desk'), {changed: function(){ loadRoster(); answers(); }, closed: function(){ focusRow('card', c.id); }}); });
      edit.setAttribute('data-card', c.id); edit.setAttribute('aria-label', 'Edit the card of ' + c.name); box.appendChild(edit);
      var areas = button('Programmes', function(){ editProgrammes(c, this); }); areas.setAttribute('aria-label', 'Programmes of ' + c.name); box.appendChild(areas);
      if(isAdmin()) accountButtons(c, box);
      cell.appendChild(box);
    });
    if(isAdmin()) window.AltioraAccounts.everyone(roster, accounts);
  }
  var accounts = {me: null, changed: function(){ return loadRoster().then(function(){ pending(); return roster; }); }, closed: function(id){ focusRow('account', id); }};
  function focusRow(what, id){ var b = $('roster').querySelector('[data-' + what + '="' + id + '"]'); if(b) b.focus(); }
  function accountButtons(c, box){
    var b = c.account ? button('Account', function(){ window.AltioraAccounts.open(c, accounts); }, '', null)
                      : button('Make account', function(){ var box = $('account-desk'); box.innerHTML = ''; box.className = ''; box.hidden = false; window.AltioraAccounts.make(c, accounts, function(p){ box.appendChild(p); }); });
    b.setAttribute('data-account', c.id); b.setAttribute('aria-label', (c.account ? 'Account of ' : 'Make account for ') + c.name); box.appendChild(b);
  }
  $('add-member').addEventListener('submit', function(e){
    e.preventDefault();
    var f = this, s = $('add-summary'), progs = [].filter.call(f.querySelectorAll('[name=programme]'), function(x){ return x.checked; }).map(function(x){ return x.value; });
    s.hidden = true; [].forEach.call(f.querySelectorAll('[data-error-for]'), function(x){ x.hidden = true; });
    f.querySelector('button[type=submit]').disabled = true;
    var body = {name: f.elements.name.value, programmes: progs, role: f.elements.role.value};
    if(f.elements.username.value) body.username = f.elements.username.value;
    call('POST', 'manage/members', body).then(function(j){
      f.reset(); window.AltioraAccounts.links(j.links, j.message); loadRoster();
    }).catch(function(err){
      s.textContent = err.message; s.hidden = false;
      var fields = (err.body || {}).fields || {};
      Object.keys(fields).forEach(function(k){ var p = f.querySelector('[data-error-for="' + k + '"]'); if(p){ p.textContent = fields[k]; p.hidden = false; } });
      (fields.name ? f.elements.name : fields.username ? f.elements.username : s).focus();
    }).then(function(){ f.querySelector('button[type=submit]').disabled = false; });
  });

  var progCard = null, progOpener = null;
  var rows = 0;
  function progRow(f, list, add){
    var row = el('div', null, 'listing-row prog-row'), n = ++rows;
    var sid = 'prog-p-' + n, iid = 'prog-i-' + n;
    var l1 = el('label', 'Programme'), sel = el('select'); l1.htmlFor = sid; sel.id = sid; sel.name = 'programme';
    roster.programmes.forEach(function(p){ var o = el('option', p.title); o.value = p.key; sel.appendChild(o); });
    var l2 = el('label', 'Interest, in their words'), inp = el('input'); l2.htmlFor = iid; inp.id = iid; inp.type = 'text'; inp.name = 'interest'; inp.maxLength = 120; inp.dir = 'auto'; inp.autocomplete = 'off';
    var opt = el('small', ' Optional'); l2.appendChild(opt);
    if(f){ sel.value = f.programme; inp.value = f.interest || ''; row.dataset.foundation = f.foundation || ''; }
    [l1, sel, l2, inp].forEach(function(x){ row.appendChild(x); });
    row.appendChild(button('Remove this programme', function(){ row.remove(); add.focus(); }));
    sel.addEventListener('change', function(){ row.dataset.foundation = ''; });
    list.appendChild(row);
    return sel;
  }
  function progValues(list){
    return [].map.call(list.children, function(row){
      return {programme: row.querySelector('select').value, interest: row.querySelector('input').value, foundation: row.dataset.foundation || undefined};
    });
  }
  function checked(path, body, place, done, bad){
    return K.call('POST', path, body).then(function(r){
      siteState();
      if(r.code === 200) return done(r.j);
      if(r.code !== 422 || !r.j.flags || !r.j.flags.length) return bad(K.said(r), r.j);
      K.ask({title: 'The safety check stopped on this.', text: 'Read it again, and save it only if it is fine for everyone to see. Your name is kept with it in the log.', list: r.j.flags, yes: 'Save it anyway', no: 'Go back',
        place: place, run: function(){ return K.call('POST', path, Object.assign({}, body, {accept_flags: r.j.flags})); }, done: function(x){ done(x.j); }});
      return null;
    });
  }
  function editProgrammes(c, opener){
    progCard = c; progOpener = opener;
    $('prog-title').textContent = 'Programmes for ' + c.name;
    $('prog-rows').innerHTML = '';
    c.focus.forEach(function(f){ progRow(f, $('prog-rows'), $('prog-add')); });
    $('prog-form').hidden = false; $('prog-title').tabIndex = -1; $('prog-title').focus();
  }
  $('prog-add').addEventListener('click', function(){ progRow(null, $('prog-rows'), this).focus(); });
  $('prog-cancel').addEventListener('click', function(){ $('prog-form').hidden = true; if(progOpener) progOpener.focus(); });
  $('prog-form').addEventListener('submit', function(e){
    e.preventDefault();
    var save = this.querySelector('button[type=submit]'), row = save.parentNode; if(save.disabled) return;
    K.hold([save], checked('manage/cards/' + progCard.id + '/programmes', {focus: progValues($('prog-rows'))}, function(p){ row.before(p); }, function(j){
      $('prog-form').hidden = true; msg(j.message); msgBox.focus(); loadRoster();
    }, function(text){ msg(text, true); msgBox.focus(); }));
  });

  var team = null, teamChanged = false, LEADS = {executive: ['Executive', 'an Executive'], head: ['Head', 'a Head']};
  function loadTeam(){
    return call('GET', 'manage/team').then(function(j){
      team = {shown: j.people.filter(function(p){ return p.shown; }), out: j.people.filter(function(p){ return !p.shown; }), founder: j.founder, seen: j.seen};
      teamChanged = false; drawTeam();
    }).catch(function(e){ msg(e.message, true); });
  }
  function called(p){ return p.name + ' (' + p.id + ')'; }
  function teamRow(list, p, act, then){
    var li = el('li'), who = el('span', null, 'who'), name = el('b', p.name), b = button(act, then);
    li.dataset.id = p.id; name.dir = 'auto'; who.appendChild(name); who.appendChild(el('small', p.id));
    b.setAttribute('aria-label', act + ' ' + called(p));
    li.appendChild(who); li.appendChild(b); list.appendChild(li);
    return li;
  }
  function teamNote(text){ teamChanged = true; $('team-note').textContent = text + ' Not saved yet.'; }
  function changeTeam(p, text, control){
    drawTeam(); teamNote(text);
    document.querySelector('.team-list [data-id="' + p.id + '"] ' + control).focus();
  }
  function drawFounder(){
    var sel = $('team-founder'), f = team.founder, found = team.shown.filter(function(p){ return p.id === f.found; })[0];
    function add(value, text){ var o = el('option', text); o.value = value; sel.appendChild(o); }
    sel.innerHTML = '';
    add('', found ? 'The name under the letter: ' + called(found) : 'The name under the letter, ' + f.signed + ': not on the page');
    team.shown.forEach(function(p){ add(p.id, called(p)); });
    if(f.set && !team.shown.some(function(p){ return p.id === f.set; })) add(f.set, called({name: f.name, id: f.set}) + ', not on the page now');
    sel.value = f.set;
  }
  $('team-founder').addEventListener('change', function(){
    var id = team.founder.set = this.value, p = team.shown.filter(function(x){ return x.id === id; })[0];
    teamNote(p ? p.name + ' is the founder.' : 'Nobody is chosen as the founder.');
  });
  function leads(p){
    var box = el('span', null, 'leads');
    Object.keys(LEADS).forEach(function(role){
      var lab = el('label', null, 'check'), tick = el('input'); tick.type = 'checkbox'; tick.checked = p.roles.indexOf(role) >= 0;
      tick.setAttribute('aria-label', LEADS[role][0] + ': ' + called(p)); lab.appendChild(tick); lab.appendChild(document.createTextNode(LEADS[role][0]));
      tick.addEventListener('change', function(){
        p.roles = Object.keys(LEADS).filter(function(r){ return r === role ? tick.checked : p.roles.indexOf(r) >= 0; });
        teamNote(p.name + (tick.checked ? ' is ' : ' is no longer ') + LEADS[role][1] + '.');
      });
      box.appendChild(lab);
    });
    return box;
  }
  function drawTeam(){
    var shown = $('team-shown'), out = $('team-out'), none = team.shown.filter(function(p){ return p.no_programme; }).length, flag = $('team-no-programme');
    shown.innerHTML = out.innerHTML = '';
    $('team-form').hidden = false; flag.hidden = !none; flag.textContent = none === 1 ? '1 person on the page has no programme yet. Choose one in the Roster, with Programmes. Visitors are not told that it is missing.'
      : none + ' people on the page have no programme yet. Choose one for each in the Roster, with Programmes. Visitors are not told that it is missing.';
    drawFounder();
    team.shown.forEach(function(p, i){
      var sel = el('select'), li = teamRow(shown, p, 'Leave out', function(){
        var led = team.founder.set === p.id; if(led) team.founder.set = '';
        team.shown.splice(i, 1); p.double = null; team.out.push(p); changeTeam(p, p.name + (led ? ' is left out, so they are no longer chosen as the founder.' : ' is left out.'), 'button');
      });
      if(p.no_programme) li.firstChild.appendChild(el('span', 'No programme yet', 'badge warn'));
      li.insertBefore(leads(p), li.lastChild);
      sel.setAttribute('aria-label', 'Number of ' + called(p));
      team.shown.forEach(function(_, n){ var o = el('option', n + 1); o.value = n; sel.appendChild(o); });
      sel.value = i; li.insertBefore(sel, li.firstChild);
      sel.addEventListener('change', function(){
        team.shown.splice(i, 1); team.shown.splice(+sel.value, 0, p); changeTeam(p, p.name + ' is number ' + (+sel.value + 1) + '.', 'select');
      });
    });
    team.out.forEach(function(p, i){
      var other = team.shown.filter(function(x){ return x.id === p.double; })[0], li = teamRow(out, p, 'Show', function(){
        team.out.splice(i, 1); team.shown.push(p); changeTeam(p, p.name + ' is shown, as number ' + team.shown.length + '.', 'select');
      });
      if(p.roles.length) li.firstChild.appendChild(el('small', p.roles.map(function(r){ return LEADS[r][0]; }).join(', ') + ' once shown again'));
      if(other) li.appendChild(el('p', 'Looks like the same person as ' + other.id + ', which is shown.', 'small muted'));
    });
    if(!team.shown.length) shown.appendChild(el('li', 'Nobody is shown.', 'muted'));
    $('team-out-box').hidden = !team.out.length;
  }
  $('team-form').addEventListener('submit', function(e){
    e.preventDefault();
    var note = $('team-note'), save = this.querySelector('button[type=submit]'), id = function(p){ return p.id; };
    var shown = team.shown.map(id), left = team.out.filter(function(p){ return shown.indexOf(p.double) < 0; }), out = left.map(id);
    var is = function(role){ return team.shown.concat(left).filter(function(p){ return p.roles.indexOf(role) >= 0; }).map(id); };
    save.disabled = true; note.textContent = 'Saving\u2026';
    call('POST', 'manage/team', {shown: shown, left_out: out, roles: {founder: team.founder.set, executive: is('executive'), head: is('head')}, seen: team.seen}).then(function(j){
      return Promise.all([loadTeam(), loadCards()]).then(function(){ note.textContent = j.message; });
    }).catch(function(err){ note.textContent = err.message; }).then(function(){ save.disabled = false; save.focus(); });
  });

  var waitingRows = [];
  $('approve-all').querySelector('button').addEventListener('click', function(){
    var row = $('approve-all'); row.hidden = true;
    window.AltioraAccounts.approve(waitingRows, {place: function(f){ row.after(f); }, back: function(){ row.hidden = false; row.firstElementChild.focus(); }, changed: accounts.changed});
  });
  function pending(){
    return call('GET', 'manage/pending').then(function(j){
      $('pending-box').hidden = !j.pending.length; $('approve-all').hidden = j.pending.length < 2; waitingRows = j.pending;
      K.sync($('pending'), j.pending, function(p){
        var row = el('div', null, 'listing-row'), b = el('b', p.name); b.dir = 'auto'; b.id = 'pending-' + p.id; row.appendChild(b);
        row.appendChild(el('p', 'Programmes: ' + (p.focus.length ? p.focus.map(function(f){ return roster ? progTitle(f.programme) : f.programme; }).join(', ') : 'none') + '. From ' + p.source + '.', 'small'));
        if(p.same_name.length) row.appendChild(el('p', 'A card with the same name exists (' + p.same_name.join(', ') + '). Check it is not the same person.', 'notice warn small'));
        var btns = el('div', null, 'btns');
        btns.appendChild(button('Approve', function(){
          btns.hidden = true;
          window.AltioraAccounts.approve([p], {place: function(f){ row.appendChild(f); }, back: function(){ btns.hidden = false; btns.firstChild.focus(); }, changed: accounts.changed});
        }, 'solid', b.id));
        btns.appendChild(button('Do not add', function(){
          K.ask({title: 'Do not add ' + p.name + '?', text: 'No card or account is made, and the row leaves this list.', yes: 'Do not add', no: 'Go back', hide: [btns], place: function(x){ btns.before(x); },
            run: function(){ return K.call('POST', 'manage/pending/' + p.id + '/reject', {}); }, done: function(r){ msg(r.j.message); msgBox.focus(); pending(); }});
        }, '', b.id));
        btns.appendChild(button('Edit', function(){ editPending(p, row, btns, b.id); }, '', b.id));
        row.appendChild(btns); return row;
      }, '');
    }).catch(function(e){ msg(e.message, true); });
  }
  function editPending(p, row, btns, about){
    var f = el('form'), w = el('div', null, 'field'), lab = el('label', 'Name to show'), name = el('input'), err = el('p', '', 'field-error'), list = el('div', null, 'listing-rows'), acts = el('div', null, 'btns');
    lab.htmlFor = name.id = 'pending-name-' + p.id; name.type = 'text'; name.maxLength = 200; name.dir = 'auto'; name.autocomplete = 'off'; name.spellcheck = false; name.setAttribute('autocorrect', 'off'); name.value = p.name; f.noValidate = true;
    err.hidden = true; err.id = name.id + '-err'; name.setAttribute('aria-describedby', about + ' ' + err.id); err.setAttribute('role', 'alert');
    [lab, name, err].forEach(function(x){ w.appendChild(x); }); f.appendChild(w); f.appendChild(list);
    var add = button('Add a programme', function(){ progRow(null, list, add).focus(); }, '', about), save = el('button', 'Save', 'btn small solid'); save.type = 'submit'; save.setAttribute('aria-describedby', about);
    p.focus.forEach(function(x){ progRow(x, list, add); });
    acts.appendChild(add); acts.appendChild(save); acts.appendChild(button('Cancel', function(){ f.remove(); btns.hidden = false; btns.lastChild.focus(); }, '', about)); f.appendChild(acts);
    f.addEventListener('submit', function(e){
      e.preventDefault(); if(save.disabled) return; err.hidden = true; name.removeAttribute('aria-invalid');
      K.hold([save], checked('manage/pending/' + p.id + '/edit', {name: name.value, focus: progValues(list)}, function(x){ acts.before(x); }, function(j){ msg(j.message); msgBox.focus(); pending(); },
        function(text, j){ err.textContent = text; err.hidden = false; if(j.fields && j.fields.name){ name.setAttribute('aria-invalid', 'true'); name.focus(); } }));
    });
    btns.hidden = true; row.appendChild(f); name.focus();
  }

  function answers(){
    call('GET', 'manage/answers').then(function(j){
      var make = function(s){ return answer(s, j.cards); }, waits = function(s){ return s.status === 'waiting'; };
      K.sync($('waiting'), j.submissions.filter(waits), make, 'Nothing is waiting.');
      K.sync($('decided'), j.submissions.filter(function(s){ return !waits(s); }), make, 'Nothing decided yet.');
    }).catch(function(e){ msg(e.message, true); });
  }
  function chooser(s, cards){
    var box = el('div', null, 'field'), id = 'card-' + s.id, lab = el('label', 'Card to update'), sel = el('select');
    lab.htmlFor = id; sel.id = id;
    var first = el('option', 'Choose a card'); first.value = ''; sel.appendChild(first);
    cards.forEach(function(c){
      var o = el('option', c.name + (c.live ? ' \u00b7 has a live profile' : '') + ((s.name_matches || []).indexOf(c.id) >= 0 ? ' \u00b7 same name' : ''));
      o.value = c.id; sel.appendChild(o);
    });
    var add = el('option', 'Add as a new member'); add.value = 'new'; sel.appendChild(add);
    box.appendChild(lab); box.appendChild(sel);
    return [box, sel];
  }
  var FIELD = {name: 'Name', statement: 'Statement', bio: 'Introduction', activities: 'Activities', contact: 'Contact'};
  function answer(s, cards){
    var box = el('div', null, 'listing-row answer'), left = el('div', null, 'answer-pic-box'), right = el('div'), pick = null, pic = null, about = 'answer-' + s.id;
    if(s.files && s.files.photo_full) pic = window.AltioraPicture({id: s.id, waiting: s.status === 'waiting', kept: s.status !== 'waiting' && s.picture_edited, files: s.files, path: 'manage/answers/' + s.id + '/file/', box: box, left: left, about: about, say: msg});
    var from = el('p', s.form_title + (s.member_id ? ' \u00b7 ' + s.shown_name + ' (' + s.member_id + ')' : '') + ' \u00b7 received ' + s.received.replace('T', ' ').slice(0, 16) + ' UTC', 'small muted'); from.id = about; right.appendChild(from);
    if(s.needs_card && s.status === 'waiting'){
      var who = el('p', 'Says it is from: '), nm = el('b', s.values.name || '(no name)'); nm.dir = 'auto'; who.appendChild(nm); who.id = about + '-who'; right.appendChild(who); about = who.id + ' ' + about;
      right.appendChild(el('p', 'This answer came without an account, so anyone could have typed this name. Before you publish, check with the member that they sent it.', 'notice warn small'));
      if(s.same_name && s.same_name.length) right.appendChild(el('p', (s.same_name.length === 1 ? 'Another answer waiting here gives' : s.same_name.length + ' other answers waiting here give') + ' the same name. Check with the member which one is theirs.', 'notice warn small'));
    }
    Object.keys(s.values).forEach(function(k){
      if(k === 'consent') return;
      var v = s.values[k]; if(typeof v === 'object' && v) v = JSON.stringify(v);
      var p = el('div'); p.appendChild(el('b', FIELD[k] || k)); var t = el('p', v === true ? 'yes' : v === false ? 'no' : v || '(empty)', 'small'); t.dir = 'auto'; p.appendChild(t); right.appendChild(p);
    });
    right.appendChild(el('p', 'Agreement given: ' + (s.values.consent ? 'yes' : 'no'), 'small muted'));
    var row = el('div', null, 'btns');
    function erase(){
      K.ask({title: 'Delete these answers and pictures for good?', text: 'Nothing changes on the site. They cannot be brought back.', yes: 'Delete for good', no: 'Keep them', hide: [row], place: function(p){ row.before(p); },
        run: function(){ return K.call('POST', 'manage/answers/' + s.id + '/delete', {}); }, done: function(r){ msg(r.j.message || 'Deleted.'); msgBox.focus(); answers(); loadRoster(); }});
    }
    if(s.status === 'waiting'){
      if(s.needs_card){ pick = chooser(s, cards); pick[1].setAttribute('aria-describedby', about); right.appendChild(pick[0]); }
      [['Approve and publish', 'approve', 'solid'], ['Do not publish', 'reject', ''], ['Delete', 'delete', '']].forEach(function(a){
        row.appendChild(button(a[0], function(){
          var body = {};
          if(a[1] === 'delete'){ erase(); return; }
          if(a[1] === 'reject'){
            K.ask({title: 'Do not publish this?', text: 'Nothing changes on the site.', reason: s.member_id ? {label: 'Reason, shown to the member on their account page'} : null, yes: 'Do not publish', no: 'Keep it waiting',
              hide: [row], place: function(p){ row.before(p); }, run: function(why){ return K.call('POST', 'manage/answers/' + s.id + '/reject', {reason: why}); },
              done: function(r){ msg(r.j.message); answers(); loadRoster(); }});
            return;
          }
          if(a[1] === 'approve' && pic && pic.editing()){ msg('Finish the picture first: press Use this picture, or Cancel.', true); pic.focus(); return; }
          if(a[1] === 'approve' && pic && pic.pending()) body.images = pic.pending();
          if(a[1] === 'approve' && pick){
            body.member_id = pick[1].value;
            if(!body.member_id){ msg('Choose which card these answers update, or Add as a new member.', true); pick[1].focus(); return; }
            var c = cards.filter(function(x){ return x.id === body.member_id; })[0];
            if(c && c.live){ if(!confirm(c.name + ' already has a live profile on the team page. Replace it with these answers? Do this only if you have checked that ' + c.name + ' sent them.')) return; body.replace_live = true; }
          }
          msg('Working\u2026');
          K.hold(K.buttons(row), call('POST', 'manage/answers/' + s.id + '/' + a[1], body).then(function(r){ msg(r.message || 'Done.'); answers(); loadRoster(); }).catch(function(e){ msg(e.message, true); }));
        }, a[2], about));
      });
    } else {
      row.appendChild(el('span', ({approved: 'Approved' + (s.member_id ? ' for the card ' + s.member_id : ''), replaced: 'Replaced by newer answers'}[s.status] || 'Not published') + (s.decided ? ' on ' + s.decided.slice(0, 10) : ''), 'small muted'));
      row.appendChild(button('Delete', erase, '', about));
    }
    right.appendChild(row);
    if(left.children.length) box.appendChild(left);
    box.appendChild(right);
    return box;
  }

  function table(caption, heads, rows, empty){
    var box = el('div', null, 'listing-row'); box.appendChild(el('h3', caption));
    if(!rows.length){ box.appendChild(el('p', empty || 'Nothing counted yet.', 'small muted')); return box; }
    var wrap = el('div', null, 'table-wrap'), t = el('table', null, 'compare'), tr = t.createTHead().insertRow();
    heads.forEach(function(x){ var th = el('th', x); th.scope = 'col'; tr.appendChild(th); });
    var tb = t.createTBody();
    rows.forEach(function(r){ var row = tb.insertRow(); r.forEach(function(v){ row.insertCell().textContent = v == null ? '' : String(v); }); });
    wrap.tabIndex = 0; wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-label', caption); wrap.appendChild(t); box.appendChild(wrap); return box;
  }
  function pct(a, b){ return b ? Math.round(100 * a / b) + '%' : ''; }
  var STEP = {opened: 'Opened', started: 'Started', sent: 'Sent', accepted: 'Accepted', rejected: 'Refused', approved: 'Approved', 'not-approved': 'Not approved', live: 'Live at once', waiting: 'Waiting for an editor', published: 'Published', verified: 'Verified', 'signed-in': 'Signed in'};
  function stats(){
    call('GET', 'manage/stats').then(function(j){
      var out = $('stats-box'); out.innerHTML = '';
      if(!j.on){ out.appendChild(el('p', 'Statistics are switched off.', 'muted')); return; }
      var t = j.totals;
      out.appendChild(table('Page views', ['Today', 'Last 7 days', 'Last 30 days'], [[t.today, t.last_7_days, t.last_30_days]]));
      out.appendChild(table('Page views by day (last 30 days)', ['Day', 'Views'], j.by_day.slice().reverse()));
      out.appendChild(table('Page views by week', ['Week starting', 'Views'], j.by_week.slice().reverse()));
      out.appendChild(table('Page views by month', ['Month', 'Views'], j.by_month.slice().reverse()));
      out.appendChild(el('p', 'The tables below cover the last 30 days. Times are in UTC.', 'small muted'));
      out.appendChild(table('Top pages', ['Page', 'Views'], j.pages));
      out.appendChild(table('Home page views', ['View', 'Times shown'], j.home_views));
      out.appendChild(table('Sites that linked here', ['Site', 'Views'], j.referrers, 'No other site has linked here yet, or visitors arrived directly.'));
      out.appendChild(table('Devices', ['Device', 'Views'], j.devices));
      out.appendChild(table('Forms, step by step', ['Form', 'Step', 'Why refused', 'Count'], j.funnels.map(function(f){ return [f[0], STEP[f[1]] || f[1], f[2], f[3]]; })));
      out.appendChild(table('Searches', ['Page', 'Searches', 'Nothing found', 'Share with nothing found'], j.searches.map(function(s){ return [s[0], s[1], s[2], pct(s[2], s[1])]; })));
      out.appendChild(table('Filters used in Find opportunities', ['Filter', 'Times'], j.filters));
      out.appendChild(table('Listings opened from a list', ['Listing', 'Opened'], j.opened));
      out.appendChild(table('Apply links followed', ['Listing', 'Clicks'], j.applied));
      out.appendChild(table('Find local help: countries chosen', ['Country', 'Times'], j.help_countries));
      out.appendChild(table('Find local help: services opened', ['Country', 'How', 'Clicks'], j.help_out));
      out.appendChild(table('Start here: paths picked', ['From page', 'To', 'Times'], j.start_paths));
      out.appendChild(table('Links to other sites followed', ['Site', 'Clicks'], j.outbound));
      out.appendChild(table('Script errors in browsers', ['Page', 'Message', 'Where', 'Count'], j.errors, 'No script errors.'));
      out.appendChild(table('Server errors by address', ['Address', 'Status', 'Count'], j.http, 'No errors.'));
      out.appendChild(table('Speed by page and device (milliseconds; layout shift in thousandths)', ['Page', 'Device', 'Measure', 'Median', '3 in 4 under', 'Visits'], j.performance));
    }).catch(function(e){ msg(e.message, true); });
  }
  if($('stats-csv')) $('stats-csv').addEventListener('click', function(){
    K.hold([this], call('GET', 'manage/stats/csv').then(function(b){
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'altiora-statistics.csv';
      document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }).catch(function(e){ msg(e.message, true); }));
  });

  $('import-files').addEventListener('click', function(){
    var b = this; b.disabled = true;
    call('POST', 'manage/listings/import-files', {}).then(function(j){
      if(window.AltioraAllListings) window.AltioraAllListings.load();
      note($('files-msg'), j.imported.length + ' listings brought in, waiting for a member to verify them.' + (j.already_there.length ? ' ' + j.already_there.length + ' were already there and were left alone.' : ''), 'ok');
    }).catch(function(e){ note($('files-msg'), e.message + (((e.body || {}).problems) || []).map(function(p){ return ' ' + p + '.'; }).join(''), 'bad'); }).then(function(){ b.disabled = false; });
  });

  var preview = null;
  function readFile(file){
    return new Promise(function(ok, bad){
      var r = new FileReader();
      r.onload = function(){ var s = String(r.result); ok(s.slice(s.indexOf(',') + 1)); };
      r.onerror = function(){ bad(new Error('The file could not be read in your browser.')); };
      r.readAsDataURL(file);
    });
  }
  if($('input-form')) $('input-form').addEventListener('submit', function(e){
    e.preventDefault();
    var f = this, s = $('input-summary'), file = f.elements.file.files[0], google = f.elements.google ? f.elements.google.value.trim() : '';
    var kind = f.querySelector('[name=kind]:checked').value;
    s.hidden = true; $('input-preview').hidden = true;
    if(!file && !google){ s.textContent = isAdmin() ? 'Choose a file, or paste a Google link.' : 'Choose a file.'; s.hidden = false; s.focus(); return; }
    if(file && google){ s.textContent = 'Choose a file or paste a link, not both.'; s.hidden = false; s.focus(); return; }
    var btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Reading\u2026';
    var req = file ? readFile(file).then(function(data){ return call('POST', 'manage/input/preview', {kind: kind, filename: file.name, data: data}); })
                   : call('POST', 'manage/input/preview', {kind: kind, google: google});
    req.then(function(j){ preview = j; drawPreview(); }).catch(function(err){ s.textContent = err.message; s.hidden = false; s.focus(); })
      .then(function(){ btn.disabled = false; btn.textContent = 'Read the file'; });
  });
  function recheck(){
    K.hold(K.buttons($('input-preview')), call('POST', 'manage/input/check', {kind: preview.kind, source: preview.source, file_kind: preview.file_kind, headers: preview.headers,
      rows: preview.rows, notes: preview.notes, mapping: preview.mapping}).then(function(j){ preview = j; drawPreview(true); }).catch(function(e){ msg(e.message, true); }));
  }
  function drawPreview(keepFocus){
    var box = $('input-preview'), p = preview, focusId = keepFocus && document.activeElement ? document.activeElement.id : null;
    box.innerHTML = ''; box.hidden = false;
    var good = p.preview.filter(function(r){ return r.ok; }).length, bad = p.preview.filter(function(r){ return r.problems.length; }).length;
    var fixes = p.preview.filter(function(r){ return r.ok && r.changes; }).length, same = p.preview.length - good - bad;
    function rows(n, one, many){ return n + (n === 1 ? ' row ' + one : ' rows ' + many) + '. '; }
    var head = el('h3', 'What the file holds: ' + K.plural(p.preview.length, 'row') + ' from ' + p.source); head.tabIndex = -1; box.appendChild(head);
    box.appendChild(el('p', rows(good, 'is ready', 'are ready') + (bad ? rows(bad, 'has a problem and cannot be imported until it is fixed in the file', 'have problems and cannot be imported until they are fixed in the file') : '') +
      (same ? rows(same, 'says what the listing already says', 'say what the listing already says') : '') + 'Nothing is saved until you press Import.', 'small'));
    if(fixes) box.appendChild(el('p', rows(fixes, 'corrects a listing that is already here', 'correct listings that are already here') + 'Read what changes in each one and tick it. An empty cell leaves what the listing says now.', 'notice warn small'));
    p.header_notes.forEach(function(t){ box.appendChild(el('p', t, 'notice warn small')); });
    var map = el('div', null, 'listing-row'); map.appendChild(el('h4', 'Columns'));
    map.appendChild(el('p', 'Each column of the file and the field it fills. Change any that are wrong; columns set to Not used are ignored.', 'small muted'));
    var grid = el('div', null, 'map-grid');
    p.headers.forEach(function(hd, i){
      var id = 'map-' + i, lab = el('label', 'Column ' + colName(i) + ': ' + (hd || '(no heading)')), sel = el('select');
      lab.htmlFor = id; sel.id = id; lab.dir = 'auto';
      var none = el('option', 'Not used'); none.value = ''; sel.appendChild(none);
      p.fields.forEach(function(fl){ var o = el('option', fl.label); o.value = fl.key; sel.appendChild(o); });
      sel.value = p.mapping[String(i)] || '';
      sel.addEventListener('change', function(){
        var m = {}; Object.keys(p.mapping).forEach(function(k){ if(p.mapping[k] !== sel.value) m[k] = p.mapping[k]; });
        if(sel.value) m[String(i)] = sel.value; else delete m[String(i)];
        p.mapping = m; recheck();
      });
      var cell = el('div', null, 'field'); cell.appendChild(lab); cell.appendChild(sel); grid.appendChild(cell);
    });
    map.appendChild(grid);
    var missing = p.fields.filter(function(fl){ return Object.keys(p.mapping).map(function(k){ return p.mapping[k]; }).indexOf(fl.key) < 0; });
    if(missing.length) map.appendChild(el('p', 'Fields no column fills: ' + missing.map(function(x){ return x.label; }).join(', ') + '.', 'small muted'));
    box.appendChild(map);
    var list = el('div', null, 'listing-rows');
    p.preview.forEach(function(r){
      var row = el('div', null, 'listing-row' + (r.ok ? '' : ' has-problems')), id = 'inc-' + r.row;
      var check = el('label', null, 'check'), inp = el('input'); inp.type = 'checkbox'; inp.id = id; inp.dataset.row = r.row; inp.checked = r.ok && !r.changes && !r.again; inp.disabled = !r.ok;
      check.appendChild(inp);
      var title = p.kind === 'opportunities' ? (r.title || '(no title)') + (r.id ? ' \u00b7 id ' + r.id : '') : (r.name || '(no name)');
      var t = el('span', 'Row ' + r.row + ': ' + title); t.dir = 'auto'; check.appendChild(t);
      row.appendChild(check);
      if(r.changes){
        row.appendChild(el('p', null, 'row-badges')).appendChild(el('span', r.changes.length ? 'Corrects a listing' : 'Nothing to change', 'badge'));
        if(r.changes.length){
          var table = el('table', null, 'kv changes'), top = el('tr'), body = el('tbody'); table.appendChild(el('caption', r.changes.length === 1 ? 'What changes: 1 value' : 'What changes: ' + r.changes.length + ' values'));
          ['Part', 'Now', 'After'].forEach(function(x){ var th = el('th', x); th.scope = 'col'; top.appendChild(th); }); table.appendChild(el('thead')).appendChild(top);
          r.changes.forEach(function(c){
            var tr = el('tr'), th = el('th', c.label); th.scope = 'row'; tr.appendChild(th);
            [['Now', c.old], ['After', c.new]].forEach(function(x){ var td = el('td'); td.dataset.head = x[0]; var v = el(x[1] ? 'span' : 'i', x[1] || 'Nothing'); if(x[1]) v.dir = 'auto'; td.appendChild(v); tr.appendChild(td); });
            body.appendChild(tr);
          });
          table.appendChild(body); row.appendChild(table);
        }
      }
      if(r.closing_soon) row.appendChild(el('p', null, 'row-badges')).appendChild(el('span', 'Closing soon', 'badge soon'));
      var dl = el('dl', null, 'row-values');
      if(!r.changes) p.fields.forEach(function(fl){
        if(!(fl.key in r.values) || !String(r.values[fl.key]).trim()) return;
        dl.appendChild(el('dt', fl.label)); var dd = el('dd', String(r.values[fl.key])); dd.dir = 'auto'; dl.appendChild(dd);
      });
      if(p.kind === 'members' && r.focus) { dl.appendChild(el('dt', 'Programmes it will get')); dl.appendChild(el('dd', r.focus.length ? r.focus.map(function(f){ return roster ? progTitle(f.programme) : f.programme; }).join(', ') : 'None')); }
      row.appendChild(dl);
      if(r.problems.length){ var ul = el('ul', null, 'notice bad small'); r.problems.forEach(function(x){ ul.appendChild(el('li', x)); }); row.appendChild(el('p', 'Problems', 'small')); row.appendChild(ul); }
      if(r.warnings.length){ var uw = el('ul', null, 'notice warn small'); r.warnings.forEach(function(x){ uw.appendChild(el('li', x)); }); row.appendChild(uw); }
      list.appendChild(row);
    });
    box.appendChild(list);
    var btns = el('div', null, 'btns'), go = button(p.kind === 'members' ? 'Import: they wait for an admin' : 'Import: they wait for a member to verify', doImport, 'solid');
    go.disabled = !good; btns.appendChild(go);
    btns.appendChild(button('Cancel', function(){ preview = null; box.hidden = true; box.innerHTML = ''; $('input-form').reset(); $('i-file').focus(); }));
    box.appendChild(btns);
    var result = el('div', null, 'notice'); result.id = 'import-result'; result.hidden = true; result.tabIndex = -1; result.setAttribute('role', 'status'); box.appendChild(result);
    if(focusId && $(focusId)) $(focusId).focus(); else head.focus();
  }
  function colName(i){ var s = ''; i += 1; while(i){ var r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; }
  function doImport(){
    var include = [].filter.call($('input-preview').querySelectorAll('input[data-row]'), function(x){ return x.checked; }).map(function(x){ return +x.dataset.row; });
    var res = $('import-result');
    if(!include.length){ note(res, 'Tick at least one row.', 'bad'); res.focus(); return; }
    var seen = {}; preview.preview.forEach(function(r){ if(r.update && include.indexOf(r.row) >= 0) seen[r.row] = r.update; });
    return call('POST', 'manage/input/import', {seen: seen, kind: preview.kind, source: preview.source, file_kind: preview.file_kind, headers: preview.headers, rows: preview.rows,
      notes: preview.notes, mapping: preview.mapping, include: include}).then(function(j){
      var box = $('input-preview'); box.innerHTML = '';
      var done = el('div', j.message, 'notice ok'); done.tabIndex = -1; done.setAttribute('role', 'status'); box.appendChild(done); done.focus();
      preview = null; $('input-form').reset();
      if(isAdmin()){ pending(); }
      if(window.AltioraAllListings) window.AltioraAllListings.load();
    }).catch(function(e){ note(res, e.message, 'bad'); res.focus(); });
  }

  start();
})();
