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
      if(!me.totp_on){ state.className = 'notice warn'; state.innerHTML = 'Turn on two-step sign-in on <a href="../">Your account</a> first. Editors and admins need it.'; return; }
      state.hidden = true; $('area').hidden = false;
      if(window.AltioraAllListings) window.AltioraAllListings.load();
      $('add-member').hidden = $('team').hidden = document.querySelector('.admin-tabs [href="#team"]').hidden = !isAdmin();
      if(D.input){ $('input').hidden = false; $('google-field').hidden = !isAdmin(); }
      if(D.stats){ $('stats').hidden = false; stats(); }
      $('import-files').hidden = !isAdmin();
      if(!isAdmin()) $('files').querySelector('p').textContent = 'An admin can bring the listing files into the database here.';
      siteState(); loadRoster(); answers(); if(isAdmin()) pending();
    }).catch(function(e){
      if(e.code === 401){ state.className = 'notice warn'; state.innerHTML = 'Please <a href="../">sign in</a> first.'; return; }
      note(state, 'This page is not available on this copy of the site.', 'warn');
    });
  }

  function progTitle(key){ var p = (roster.programmes || []).filter(function(x){ return x.key === key; })[0]; return p ? p.title : key; }
  function loadRoster(){
    if(isAdmin() && !teamChanged) loadTeam();
    return call('GET', 'manage/roster').then(function(j){ roster = j; drawRoster(); }).catch(function(e){ msg(e.message, true); });
  }
  function yes(v){ return v ? 'Yes' : 'No'; }
  function drawRoster(){
    var t = $('roster'); while(t.rows.length) t.deleteRow(0);
    [].forEach.call(t.querySelectorAll('thead,tbody'), function(x){ x.remove(); });
    var hr = t.createTHead().insertRow();
    ['Name', 'Programmes', 'Profile', 'Picture', 'Account', 'Two-step', 'Next step', ''].forEach(function(x, i){ var th = el('th', x); th.scope = 'col'; if(i === 7) th.appendChild(el('span', 'Actions', 'sr-only')); hr.appendChild(th); });
    var tb = t.createTBody();
    roster.cards.forEach(function(c){
      var r = tb.insertRow(), name = el('th', c.name); name.scope = 'row'; name.dir = 'auto'; r.appendChild(name);
      r.insertCell().textContent = c.focus.length ? c.focus.map(function(f){ return progTitle(f.programme); }).filter(function(v, i, a){ return a.indexOf(v) === i; }).join(', ') : 'None';
      r.insertCell().textContent = yes(c.profile);
      r.insertCell().textContent = yes(c.picture);
      r.insertCell().textContent = !c.account ? 'None' : c.account.status !== 'active' ? 'Suspended' : (c.account.role === 'member' ? 'Active' : 'Active, ' + c.account.role) + (c.account.has_password ? '' : ', no password yet');
      r.insertCell().textContent = c.account ? yes(c.two_step) : '';
      r.insertCell().textContent = c.next_text;
      var cell = r.insertCell(), box = el('div', null, 'btns'); box.style.marginTop = '0';
      box.appendChild(button('Programmes', function(){ editProgrammes(c, this); }));
      if(isAdmin()) accountButtons(c, box);
      cell.appendChild(box);
    });
  }
  function accountButtons(c, box){
    var a = c.account;
    function act(text, path, body, then){
      box.appendChild(button(text, function(){
        call('POST', path, body || {}).then(function(j){ if(then) then(j); else msg(j.message || 'Done.'); loadRoster(); }).catch(function(e){ msg(e.message, true); });
      }));
    }
    if(!a){ act('Make account', 'manage/accounts', {member_id: c.id, role: 'member'}, showLink); return; }
    act('New setup link', 'manage/accounts/' + a.id + '/setup-link', {}, showLink);
    if(a.id === me.id) return;
    if(a.status === 'active') act('Suspend', 'manage/accounts/' + a.id + '/suspend', {reason: 'Suspended in the admin area'});
    else act('Restore', 'manage/accounts/' + a.id + '/restore');
    var sel = el('select'), id = 'role-' + c.id, lab = el('label', 'Role for ' + c.name, 'sr-only');
    lab.htmlFor = id; sel.id = id;
    ['member', 'editor', 'admin'].forEach(function(r){ var o = el('option', r[0].toUpperCase() + r.slice(1)); o.value = r; sel.appendChild(o); });
    sel.value = a.role; box.appendChild(lab); box.appendChild(sel);
    box.appendChild(button('Change role', function(){
      if(sel.value === a.role) return;
      call('POST', 'manage/accounts/' + a.id + '/role', {role: sel.value}).then(function(j){ msg(j.message || 'Done.'); loadRoster(); }).catch(function(e){ msg(e.message, true); });
    }));
    if(a.totp_on) act('Turn off two-step', 'manage/accounts/' + a.id + '/two-step-off');
  }
  function showLink(j){
    var box = $('new-link'); box.innerHTML = ''; box.className = 'notice ok'; box.hidden = false;
    var link = location.origin + j.path;
    box.appendChild(el('p', (j.message || ('Setup link for ' + j.account + '.')) + ' It works once, until ' + j.expires.slice(0, 10) + '. It is shown only now: copy it and send it privately.'));
    var lab = el('label', 'Setup link', 'sr-only'), inp = el('input'); inp.readOnly = true; inp.value = link; inp.id = 'setup-link-value'; lab.htmlFor = inp.id; inp.style.width = '100%';
    box.appendChild(lab); box.appendChild(inp);
    var b = button('Copy the link', function(){ (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function(){ b.textContent = 'Copied'; }, function(){ inp.select(); b.textContent = 'Select the link and copy it'; }); });
    var row = el('div', null, 'btns'); row.appendChild(b); box.appendChild(row);
    box.focus(); inp.select();
  }
  $('add-member').addEventListener('submit', function(e){
    e.preventDefault();
    var f = this, s = $('add-summary'), progs = [].filter.call(f.querySelectorAll('[name=programme]'), function(x){ return x.checked; }).map(function(x){ return x.value; });
    s.hidden = true; [].forEach.call(f.querySelectorAll('[data-error-for]'), function(x){ x.hidden = true; });
    f.querySelector('button[type=submit]').disabled = true;
    call('POST', 'manage/members', {name: f.elements.name.value, programmes: progs, role: f.elements.role.value}).then(function(j){
      f.reset(); showLink(j); loadRoster();
    }).catch(function(err){
      s.textContent = err.message; s.hidden = false;
      var fields = (err.body || {}).fields || {};
      Object.keys(fields).forEach(function(k){ var p = f.querySelector('[data-error-for="' + k + '"]'); if(p){ p.textContent = fields[k]; p.hidden = false; } });
      (fields.name ? f.elements.name : s).focus();
    }).then(function(){ f.querySelector('button[type=submit]').disabled = false; });
  });

  var progCard = null, progOpener = null;
  function progRow(f){
    var row = el('div', null, 'listing-row'), n = $('prog-rows').children.length + 1;
    var sid = 'prog-p-' + n, iid = 'prog-i-' + n;
    var l1 = el('label', 'Programme'), sel = el('select'); l1.htmlFor = sid; sel.id = sid; sel.name = 'programme';
    roster.programmes.forEach(function(p){ var o = el('option', p.title); o.value = p.key; sel.appendChild(o); });
    var l2 = el('label', 'Interest, in their words'), inp = el('input'); l2.htmlFor = iid; inp.id = iid; inp.name = 'interest'; inp.maxLength = 120; inp.dir = 'auto'; inp.autocomplete = 'off';
    var opt = el('small', ' Optional'); l2.appendChild(opt);
    if(f){ sel.value = f.programme; inp.value = f.interest || ''; row.dataset.foundation = f.foundation || ''; }
    [l1, sel, l2, inp].forEach(function(x){ row.appendChild(x); });
    row.appendChild(button('Remove this programme', function(){ row.remove(); $('prog-add').focus(); }));
    sel.addEventListener('change', function(){ row.dataset.foundation = ''; });
    $('prog-rows').appendChild(row);
    return sel;
  }
  function editProgrammes(c, opener){
    progCard = c; progOpener = opener;
    $('prog-title').textContent = 'Programmes for ' + c.name;
    $('prog-rows').innerHTML = '';
    c.focus.forEach(progRow);
    $('prog-form').hidden = false; $('prog-title').tabIndex = -1; $('prog-title').focus();
  }
  $('prog-add').addEventListener('click', function(){ progRow(null).focus(); });
  $('prog-cancel').addEventListener('click', function(){ $('prog-form').hidden = true; if(progOpener) progOpener.focus(); });
  $('prog-form').addEventListener('submit', function(e){
    e.preventDefault();
    var focus = [].map.call($('prog-rows').children, function(row){
      return {programme: row.querySelector('select').value, interest: row.querySelector('input').value, foundation: row.dataset.foundation || undefined};
    });
    call('POST', 'manage/cards/' + progCard.id + '/programmes', {focus: focus}).then(function(j){
      $('prog-form').hidden = true; msg(j.message); msgBox.focus(); loadRoster();
    }).catch(function(err){ msg(err.message, true); msgBox.focus(); });
  });

  var team = null, teamChanged = false;
  function loadTeam(){
    return call('GET', 'manage/team').then(function(j){
      team = {shown: j.people.filter(function(p){ return p.shown; }), out: j.people.filter(function(p){ return !p.shown; })};
      teamChanged = false; drawTeam();
    }).catch(function(e){ msg(e.message, true); });
  }
  function teamRow(list, p, act, then){
    var li = el('li'), who = el('span'), name = el('b', p.name), b = button(act, then);
    li.dataset.id = p.id; name.dir = 'auto'; who.appendChild(name); who.appendChild(el('small', p.id));
    b.setAttribute('aria-label', act + ' ' + p.name + ' (' + p.id + ')');
    li.appendChild(who); li.appendChild(b); list.appendChild(li);
    return li;
  }
  function changeTeam(p, text, control){
    teamChanged = true; drawTeam(); $('team-note').textContent = text + ' Not saved yet.';
    document.querySelector('.team-list [data-id="' + p.id + '"] ' + control).focus();
  }
  function drawTeam(){
    var shown = $('team-shown'), out = $('team-out'); shown.innerHTML = out.innerHTML = '';
    team.shown.forEach(function(p, i){
      var sel = el('select'), li = teamRow(shown, p, 'Leave out', function(){
        team.shown.splice(i, 1); p.double = null; team.out.push(p); changeTeam(p, p.name + ' is left out.', 'button');
      });
      sel.setAttribute('aria-label', 'Number of ' + p.name + ' (' + p.id + ')');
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
      if(other) li.appendChild(el('p', 'Looks like the same person as ' + other.id + ', which is shown.', 'small muted'));
    });
    if(!team.shown.length) shown.appendChild(el('li', 'Nobody is shown.', 'muted'));
    $('team-out-box').hidden = !team.out.length;
  }
  $('team-form').addEventListener('submit', function(e){
    e.preventDefault();
    var note = $('team-note'), save = this.querySelector('button[type=submit]'), id = function(p){ return p.id; };
    var shown = team.shown.map(id), out = team.out.filter(function(p){ return shown.indexOf(p.double) < 0; }).map(id);
    save.disabled = true; note.textContent = 'Saving\u2026';
    call('POST', 'manage/team', {shown: shown, left_out: out}).then(function(j){
      return loadTeam().then(function(){ note.textContent = j.message; });
    }).catch(function(err){ note.textContent = err.message; }).then(function(){ save.disabled = false; save.focus(); });
  });

  function pending(){
    call('GET', 'manage/pending').then(function(j){
      var box = $('pending'); box.innerHTML = ''; $('pending-box').hidden = !j.pending.length;
      j.pending.forEach(function(p){
        var row = el('div', null, 'listing-row'), b = el('b', p.name); b.dir = 'auto'; row.appendChild(b);
        row.appendChild(el('p', 'Programmes: ' + (p.focus.length ? p.focus.map(function(f){ return roster ? progTitle(f.programme) : f.programme; }).join(', ') : 'none') + '. From ' + p.source + '.', 'small'));
        if(p.same_name.length) row.appendChild(el('p', 'A card with the same name exists (' + p.same_name.join(', ') + '). Check it is not the same person.', 'notice warn small'));
        var btns = el('div', null, 'btns');
        btns.appendChild(button('Approve: make card, account and link', function(){
          call('POST', 'manage/pending/' + p.id + '/approve', {}).then(function(r){ showLink(r); pending(); loadRoster(); }).catch(function(e){ msg(e.message, true); });
        }, 'solid'));
        btns.appendChild(button('Do not add', function(){
          call('POST', 'manage/pending/' + p.id + '/reject', {}).then(function(r){ msg(r.message); pending(); }).catch(function(e){ msg(e.message, true); });
        }));
        row.appendChild(btns); box.appendChild(row);
      });
    }).catch(function(e){ msg(e.message, true); });
  }

  function answers(){
    call('GET', 'manage/answers').then(function(j){
      var w = $('waiting'), d = $('decided'); w.innerHTML = ''; d.innerHTML = '';
      j.submissions.forEach(function(s){ (s.status === 'waiting' ? w : d).appendChild(answer(s, j.cards)); });
      if(!w.children.length) w.appendChild(el('p', 'Nothing is waiting.', 'muted'));
      if(!d.children.length) d.appendChild(el('p', 'Nothing decided yet.', 'muted'));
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
  function blobOf(b64){
    var t = atob(b64), u = new Uint8Array(t.length);
    for(var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
    return new Blob([u], {type: t.slice(0, 4) === 'RIFF' ? 'image/webp' : 'image/jpeg'});
  }
  function shown(im, blob){ if(im.src) URL.revokeObjectURL(im.src); if(blob) im.src = URL.createObjectURL(blob); else im.removeAttribute('src'); }
  function picture(s, box, left){
    var full = el('img', null, 'answer-pic'), small = el('img', null, 'answer-pic small-copy'), copies = el('div', null, 'small muted'), sent = {}, st = {pending: null, editing: false};
    var kept = s.status !== 'waiting' && s.picture_edited;
    small.alt = ''; full.width = full.height = 128; small.width = small.height = 72;
    copies.appendChild(small); copies.appendChild(document.createTextNode(' As on the team page'));
    left.appendChild(full); left.appendChild(copies);
    if(kept) left.appendChild(el('p', 'As the member sent it. The team page shows the edited picture. This copy is deleted with these answers.', 'small'));
    var noteP = null, open = null, panel = null, ed = null, use = null;
    function show(){
      var p = st.pending;
      shown(full, p ? blobOf(p.full) : sent.full); shown(small, p ? blobOf(p.small) : sent.small);
      copies.hidden = kept || !(p || sent.small);
      full.alt = p ? 'The edited picture, as it will be published' : 'Picture sent with this profile';
      if(noteP){ noteP.textContent = p ? 'Edited. This is the picture that will be published.' : 'As the member sent it.'; noteP.className = 'small' + (p ? ' notice warn' : ''); open.textContent = p ? 'Edit again' : 'Edit picture'; }
    }
    var ready = Promise.all([call('GET', 'manage/answers/' + s.id + '/file/photo_full'), s.files.photo_small ? call('GET', 'manage/answers/' + s.id + '/file/photo_small') : null]).then(function(x){
      sent.full = x[0]; sent.small = x[1]; show(); return x[0];
    });
    ready.catch(function(e){ msg(e.message, true); });
    var tpl = $('picture-editor');
    if(s.status !== 'waiting' || !tpl || !window.AltioraAvatar) return null;
    noteP = el('p', 'As the member sent it.', 'small'); open = button('Edit picture', function(){
      st.editing = true;
      if(!panel) return build();
      panel.hidden = false; ed.view(st.pending ? st.pending.view : {zoom: 1, x: 0, y: 0}); panel.querySelector('[data-crop]').focus();
    });
    left.appendChild(noteP); left.appendChild(open);
    function close(){ panel.hidden = true; st.editing = false; show(); open.focus(); }
    function build(){
      panel = el('div', null, 'form-card picture-edit'); panel.setAttribute('role', 'group'); panel.setAttribute('aria-label', 'Edit the picture');
      panel.appendChild(el('h4', 'Edit the picture'));
      panel.appendChild(el('p', 'Drag the picture, or use the arrow keys, to move it inside the circle. Zoom goes up to 2 times, so the picture stays sharp. Back to the sent picture puts it back exactly as the member sent it. Nothing is saved until you approve.', 'small muted'));
      var frag = tpl.content.cloneNode(true), root = frag.querySelector('[data-avatar]'), zoom = root.querySelector('[data-zoom]');
      root.setAttribute('data-avatar', 'review-' + s.id); zoom.id = 'zoom-' + s.id; root.querySelector('.zoom label').htmlFor = zoom.id;
      panel.appendChild(frag);
      var btns = el('div', null, 'btns'), cancel = button('Cancel', close);
      use = button('Use this picture', function(){
        var v = ed.view();
        if(v.zoom === 1 && v.x === 0 && v.y === 0){ st.pending = null; close(); msg('The picture will be published as the member sent it.'); return; }
        panel.inert = true; msg('Preparing the picture\u2026');
        ed.export().then(function(p){
          if(!p) throw new Error('The picture is not ready yet. Try again in a moment.');
          st.pending = {full: p.full, small: p.small, view: v}; panel.inert = false; close(); msg('Picture edited. Check it, then approve when you are ready.');
        }).catch(function(e){ panel.inert = false; msg(e.message || 'The picture could not be prepared.', true); });
      }, 'solid');
      use.disabled = true; btns.appendChild(use); btns.appendChild(cancel); panel.appendChild(btns);
      box.appendChild(panel);
      ed = window.AltioraAvatar.attach(root);
      ready.then(function(b){ ed.load(b, function(err){ if(!err){ use.disabled = false; if(st.pending) ed.view(st.pending.view); } }); });
      panel.querySelector('[data-crop]').focus();
    }
    return {editing: function(){ return st.editing; }, pending: function(){ return st.pending ? {full: st.pending.full, small: st.pending.small} : null; }, focus: function(){ (use || open).focus(); }};
  }
  var FIELD = {name: 'Name', statement: 'Statement', bio: 'Introduction', activities: 'Activities', contact: 'Contact'};
  function answer(s, cards){
    var box = el('div', null, 'listing-row answer'), left = el('div', null, 'answer-pic-box'), right = el('div'), pick = null, pic = null;
    if(s.files && s.files.photo_full) pic = picture(s, box, left);
    right.appendChild(el('p', s.form_title + (s.member_id ? ' \u00b7 ' + s.shown_name + ' (' + s.member_id + ')' : '') + ' \u00b7 received ' + s.received.replace('T', ' ').slice(0, 16) + ' UTC', 'small muted'));
    if(s.needs_card && s.status === 'waiting'){
      var who = el('p', 'Says it is from: '), nm = el('b', s.values.name || '(no name)'); nm.dir = 'auto'; who.appendChild(nm); right.appendChild(who);
      right.appendChild(el('p', 'Anyone with the shared link could send this and type any name. Before you publish, check with the member that they sent it.', 'notice warn small'));
      if(s.same_name && s.same_name.length) right.appendChild(el('p', (s.same_name.length === 1 ? 'Another answer waiting here gives' : s.same_name.length + ' other answers waiting here give') + ' the same name. Check with the member which one is theirs.', 'notice warn small'));
    }
    Object.keys(s.values).forEach(function(k){
      if(k === 'consent') return;
      var v = s.values[k]; if(typeof v === 'object' && v) v = JSON.stringify(v);
      var p = el('div'); p.appendChild(el('b', FIELD[k] || k)); var t = el('p', v === true ? 'yes' : v === false ? 'no' : v || '(empty)', 'small'); t.dir = 'auto'; p.appendChild(t); right.appendChild(p);
    });
    right.appendChild(el('p', 'Agreement given: ' + (s.values.consent ? 'yes' : 'no'), 'small muted'));
    var row = el('div', null, 'btns');
    if(s.status === 'waiting'){
      if(s.needs_card){ pick = chooser(s, cards); right.appendChild(pick[0]); }
      [['Approve and publish', 'approve', 'solid'], ['Do not publish', 'reject', ''], ['Delete', 'delete', '']].forEach(function(a){
        var b = button(a[0], function(){
          var body = {};
          if(a[1] === 'delete' && !confirm('Delete these answers and pictures for good?')) return;
          if(a[1] === 'approve' && pic && pic.editing()){ msg('Finish the picture first: press Use this picture, or Cancel.', true); pic.focus(); return; }
          if(a[1] === 'approve' && pic && pic.pending()) body.images = pic.pending();
          if(a[1] === 'approve' && pick){
            body.member_id = pick[1].value;
            if(!body.member_id){ msg('Choose which card these answers update, or Add as a new member.', true); pick[1].focus(); return; }
            var c = cards.filter(function(x){ return x.id === body.member_id; })[0];
            if(c && c.live){ if(!confirm(c.name + ' already has a live profile on the team page. Replace it with these answers? Do this only if you have checked that ' + c.name + ' sent them.')) return; body.replace_live = true; }
          }
          b.disabled = true; msg('Working\u2026');
          call('POST', 'manage/answers/' + s.id + '/' + a[1], body).then(function(r){ msg(r.message || 'Done.'); answers(); loadRoster(); }).catch(function(e){ msg(e.message, true); b.disabled = false; });
        }, a[2]);
        row.appendChild(b);
      });
    } else {
      row.appendChild(el('span', ({approved: 'Approved' + (s.member_id ? ' for the card ' + s.member_id : ''), replaced: 'Replaced by newer answers'}[s.status] || 'Not published') + (s.decided ? ' on ' + s.decided.slice(0, 10) : ''), 'small muted'));
      row.appendChild(button('Delete', function(){ if(confirm('Delete for good?')) call('POST', 'manage/answers/' + s.id + '/delete', {}).then(answers); }));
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
    wrap.appendChild(t); box.appendChild(wrap); return box;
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
    call('GET', 'manage/stats/csv').then(function(b){
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'altiora-statistics.csv';
      document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }).catch(function(e){ msg(e.message, true); });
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
    call('POST', 'manage/input/check', {kind: preview.kind, source: preview.source, file_kind: preview.file_kind, headers: preview.headers,
      rows: preview.rows, notes: preview.notes, mapping: preview.mapping}).then(function(j){ preview = j; drawPreview(true); }).catch(function(e){ msg(e.message, true); });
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
