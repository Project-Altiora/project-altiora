(function(){
  var pw = '', forms = {}, $ = function(id){ return document.getElementById(id); };
  try { pw = sessionStorage.getItem('altiora-admin') || ''; } catch(e) {}
  function api(path, body){
    return fetch('/api/admin/' + path, {method: body ? 'POST' : 'GET', headers: {'X-Admin-Token': pw, 'Content-Type': 'application/json'},
      body: body ? JSON.stringify(body) : undefined, cache: 'no-store'}).then(function(r){
      if(r.headers.get('Content-Type').indexOf('json') < 0) return r.blob();
      return r.json().then(function(j){ if(!r.ok) throw new Error(j.error || j.message || 'Failed'); return j; });
    });
  }
  function msg(t, bad){ var m = $('msg'); m.className = 'msg' + (bad ? ' err' : ''); m.textContent = t; }
  function el(tag, text, cls){ var e = document.createElement(tag); if(text != null) e.textContent = text; if(cls) e.className = cls; return e; }
  $('login').addEventListener('submit', function(e){ e.preventDefault(); pw = $('pw').value; start(); });
  function start(){
    api('invites').then(function(j){
      try { sessionStorage.setItem('altiora-admin', pw); } catch(e) {}
      $('login').hidden = true; $('app').hidden = false;
      forms = {}; $('form').innerHTML = '';
      j.forms.forEach(function(f){ forms[f.id] = f; var o = el('option', f.title + (f.on ? '' : ' (switched off)')); o.value = f.id; $('form').appendChild(o); });
      var main = j.forms.filter(function(f){ return f.on && f.target === 'member'; })[0]; if(main) $('form').value = main.id;
      var mem = $('member'); mem.length = 1; j.cards.forEach(function(c){ var o = el('option', c.name); o.value = c.id; mem.appendChild(o); });
      formChosen(); invites(j.invites); load(); if(j.accounts) accounts(); else $('accounts-box').hidden = true; if(j.analytics) stats(); else $('stats-box').hidden = true;
    }).catch(function(e){ msg(e.message, true); });
  }
  function formChosen(){
    var f = forms[$('form').value] || {}, one = f.mode === 'invite';
    $('member-box').hidden = !one;
    $('link-hint').textContent = one ? 'This link opens the form for the member you choose. Making a new one switches off their older links.'
      : f.target === 'member' ? 'One shared link for every member: post it in your group chat. Anyone who has it can open the form until it expires or you switch it off. Making a new link switches off the old one, so post the new one in its place.'
      : 'One shared link for a group. Anyone who has it can open the form until it expires or you switch it off.';
  }
  $('form').addEventListener('change', formChosen);
  function invites(list){
    var box = $('invites'); box.innerHTML = '';
    if(!list.length){ box.appendChild(el('p', 'No links yet.', 'muted')); return; }
    var t = el('table'), hr = t.insertRow(); ['Form', 'For', 'Made', 'Works until', 'Used', ''].forEach(function(x){ hr.appendChild(el('th', x)); });
    list.slice().reverse().forEach(function(v){
      var r = t.insertRow();
      [v.form, v.member_id || 'Everyone with the link', v.created.slice(0, 10), v.expires.slice(0, 10), v.uses + ' of ' + v.max_uses].forEach(function(x){ r.insertCell().textContent = x; });
      var c = r.insertCell();
      if(v.revoked) c.textContent = 'Switched off';
      else if(new Date(v.expires) < new Date()) c.textContent = 'Expired';
      else { var b = el('button', 'Switch off', 'ghost'); b.addEventListener('click', function(){ api('invites/' + v.ref + '/revoke', {}).then(function(){ msg('Link switched off.'); start(); }); }); c.appendChild(b); }
    });
    box.appendChild(t);
  }
  $('invite').addEventListener('submit', function(e){
    e.preventDefault();
    var f = forms[$('form').value] || {};
    api('invites', {form: $('form').value, member_id: f.mode === 'invite' ? $('member').value : '', days: +$('days').value}).then(function(j){
      var box = $('newlink'); box.innerHTML = '';
      var link = location.origin + j.path;
      box.appendChild(el('p', f.mode === 'link' ? 'New shared link. It is shown only once, so copy it now and post it in your group chat. It works until ' + j.expires.slice(0, 10) + '.' : 'New link. It is shown only once, so copy it now:'));
      box.appendChild(el('p', link, 'link'));
      var b = el('button', 'Copy link', 'ghost'); b.type = 'button';
      b.addEventListener('click', function(){ (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function(){ b.textContent = 'Copied'; }, function(){ b.textContent = 'Select the link and copy it'; }); });
      box.appendChild(b);
      api('invites').then(function(j2){ invites(j2.invites); });
    }).catch(function(e){ msg(e.message, true); });
  });
  function load(){
    api('submissions').then(function(j){
      var w = $('waiting'), d = $('decided'); w.innerHTML = ''; d.innerHTML = '';
      j.submissions.forEach(function(s){ (s.status === 'waiting' ? w : d).appendChild(card(s, j.cards)); });
      if(!w.children.length) w.appendChild(el('p', 'Nothing is waiting.', 'muted'));
    }).catch(function(e){ msg(e.message, true); });
  }
  function chooser(s, cards){
    var box = el('div'), id = 'card-' + s.id, lab = el('label', 'Card to update'), sel = el('select');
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
  function shown(im, blob){
    if(im.src) URL.revokeObjectURL(im.src);
    if(blob) im.src = URL.createObjectURL(blob); else im.removeAttribute('src');
  }
  function picture(s, box, left){
    var full = el('img'), small = el('img', null, 'small-copy'), copies = el('div', null, 'copies'), sent = {}, st = {pending: null, editing: false};
    var kept = s.status !== 'waiting' && s.picture_edited;
    small.alt = '';
    copies.appendChild(small); copies.appendChild(document.createTextNode('As on the team page'));
    left.appendChild(full); left.appendChild(copies);
    if(kept) left.appendChild(el('p', 'As the member sent it. The team page shows the edited picture. This copy is deleted with these answers.', 'pic-note'));
    var note = null, open = null, panel = null, ed = null, use = null;
    function show(){
      var p = st.pending;
      shown(full, p ? blobOf(p.full) : sent.full);
      shown(small, p ? blobOf(p.small) : sent.small);
      copies.hidden = kept || !(p || sent.small);
      full.alt = p ? 'The edited picture, as it will be published' : 'Picture sent with this profile';
      if(note){
        note.textContent = p ? 'Edited. This is the picture that will be published.' : 'As the member sent it.';
        note.className = 'pic-note' + (p ? ' edited' : '');
        open.textContent = p ? 'Edit again' : 'Edit picture';
      }
    }
    var ready = Promise.all([api('submissions/' + s.id + '/file/photo_full'),
                             s.files.photo_small ? api('submissions/' + s.id + '/file/photo_small') : null]).then(function(x){
      sent.full = x[0]; sent.small = x[1]; show(); return x[0];
    });
    ready.catch(function(e){ msg(e.message, true); });
    var tpl = $('picture-editor');
    if(s.status !== 'waiting' || !tpl || !window.AltioraAvatar) return null;
    note = el('p', 'As the member sent it.', 'pic-note');
    open = el('button', 'Edit picture', 'ghost'); open.type = 'button';
    left.appendChild(note); left.appendChild(open);
    function close(){ panel.hidden = true; st.editing = false; show(); open.focus(); }
    function build(){
      panel = el('div', null, 'picture-edit');
      panel.setAttribute('role', 'group'); panel.setAttribute('aria-label', 'Edit the picture');
      panel.appendChild(el('h3', 'Edit the picture'));
      panel.appendChild(el('p', 'Drag the picture, or use the arrow keys, to move it inside the circle. Zoom goes up to 2 times, so the picture stays sharp. Back to the sent picture puts it back exactly as the member sent it. Nothing is saved until you approve.', 'muted'));
      var frag = tpl.content.cloneNode(true), root = frag.querySelector('[data-avatar]'), zoom = root.querySelector('[data-zoom]');
      root.setAttribute('data-avatar', 'review-' + s.id);
      zoom.id = 'zoom-' + s.id; root.querySelector('.zoom label').htmlFor = zoom.id;
      panel.appendChild(frag);
      var btns = el('div', null, 'row'), cancel = el('button', 'Cancel', 'ghost');
      use = el('button', 'Use this picture'); use.type = cancel.type = 'button'; use.disabled = true;
      btns.appendChild(use); btns.appendChild(cancel); panel.appendChild(btns);
      box.insertBefore(panel, box.firstChild);
      ed = window.AltioraAvatar.attach(root);
      ready.then(function(b){
        ed.load(b, function(err){ if(!err){ use.disabled = false; if(st.pending) ed.view(st.pending.view); } });
      });
      cancel.addEventListener('click', close);
      use.addEventListener('click', function(){
        var v = ed.view();
        if(v.zoom === 1 && v.x === 0 && v.y === 0){ st.pending = null; close(); msg('The picture will be published as the member sent it.'); return; }
        panel.inert = true; msg('Preparing the picture\u2026');
        ed.export().then(function(p){
          if(!p) throw new Error('The picture is not ready yet. Try again in a moment.');
          st.pending = {full: p.full, small: p.small, view: v};
          panel.inert = false; close(); msg('Picture edited. Check it on the left, then approve when you are ready.');
        }).catch(function(e){ panel.inert = false; msg(e.message || 'The picture could not be prepared.', true); });
      });
    }
    open.addEventListener('click', function(){
      st.editing = true;
      if(!panel) return build();
      panel.hidden = false;
      ed.view(st.pending ? st.pending.view : {zoom: 1, x: 0, y: 0});
      panel.querySelector('[data-crop]').focus();
    });
    return {
      editing: function(){ return st.editing; },
      pending: function(){ return st.pending ? {full: st.pending.full, small: st.pending.small} : null; },
      focus: function(){ (use || open).focus(); }
    };
  }
  function card(s, cards){
    var box = el('div', null, 'box sub'), left = el('div'), right = el('div'), pick = null, pic = null;
    if(s.files && s.files.photo_full) pic = picture(s, box, left);
    right.appendChild(el('p', s.form_title + (s.member_id ? ' \u00b7 ' + s.member_id : '') + ' \u00b7 received ' + s.received.replace('T', ' ').slice(0, 16) + ' UTC', 'muted'));
    if(s.needs_card && s.status === 'waiting'){
      var who = el('p', null, 'who'); who.appendChild(document.createTextNode('Says it is from: ')); var nm = el('b', s.values.name || '(no name)'); nm.dir = 'auto'; who.appendChild(nm); right.appendChild(who);
      right.appendChild(el('p', 'Anyone with the shared link can send this form and type any name. Before you publish, check with the member that they sent it.', 'note'));
      if(s.same_name && s.same_name.length) right.appendChild(el('p', (s.same_name.length === 1 ? 'Another answer waiting here gives' : s.same_name.length + ' other answers waiting here give') + ' the same name. Check with the member which one is theirs.', 'note'));
    }
    Object.keys(s.values).forEach(function(k){ if(k === 'consent') return; var p = el('div'); p.appendChild(el('b', k)); var v = el('pre', s.values[k] === true ? 'yes' : s.values[k] === false ? 'no' : s.values[k] || '(empty)'); v.dir = 'auto'; p.appendChild(v); right.appendChild(p); });
    right.appendChild(el('p', 'Agreement given: ' + (s.values.consent ? 'yes' : 'no'), 'muted'));
    var row = el('div', null, 'row');
    if(s.status === 'waiting'){
      if(s.needs_card){ pick = chooser(s, cards); row.appendChild(pick[0]); }
      [['Approve and publish', 'approve', ''], ['Do not publish', 'reject', 'ghost'], ['Delete', 'delete', 'danger']].forEach(function(a){
        var b = el('button', a[0], a[2]); b.addEventListener('click', function(){
          var body = {};
          if(a[1] === 'delete' && !confirm('Delete these answers and pictures for good?')) return;
          if(a[1] === 'approve' && pic && pic.editing()){ msg('Finish the picture first: press Use this picture, or Cancel.', true); pic.focus(); return; }
          if(a[1] === 'approve' && pic && pic.pending()) body.images = pic.pending();
          if(a[1] === 'approve' && pick){
            body.member_id = pick[1].value;
            if(!body.member_id){ msg('Choose which card these answers update, or Add as a new member.', true); pick[1].focus(); return; }
            var c = cards.filter(function(x){ return x.id === body.member_id; })[0];
            if(c && c.live){
              if(!confirm(c.name + ' already has a live profile on the team page. Replace it with these answers? Do this only if you have checked that ' + c.name + ' sent them.')) return;
              body.replace_live = true;
            }
          }
          b.disabled = true; msg('Working\u2026');
          api('submissions/' + s.id + '/' + a[1], body).then(function(r){ msg(r.message || 'Done.'); load(); }).catch(function(e){ msg(e.message, true); b.disabled = false; });
        }); row.appendChild(b);
      });
    } else {
      row.appendChild(el('span', ({approved: 'Approved' + (s.member_id ? ' for the card ' + s.member_id : ''), replaced: 'Replaced by newer answers'}[s.status] || 'Not published') + (s.decided ? ' on ' + s.decided.slice(0, 10) : ''), 'muted'));
      var del = el('button', 'Delete', 'ghost'); del.addEventListener('click', function(){ if(confirm('Delete for good?')) api('submissions/' + s.id + '/delete', {}).then(load); }); row.appendChild(del);
    }
    right.appendChild(row); box.appendChild(left); box.appendChild(right);
    return box;
  }
  function showLink(j){
    var box = $('acc-link'); box.innerHTML = '';
    box.appendChild(el('p', 'Setup link for ' + j.account + ', shown once, works until ' + j.expires.slice(0, 10) + ':'));
    var inp = el('input'); inp.readOnly = true; inp.value = location.origin + j.path; inp.style.width = '100%'; box.appendChild(inp); inp.select();
  }
  function accounts(){
    api('accounts').then(function(j){
      $('accounts-box').hidden = false;
      var sel = $('acc-card'), have = {}; sel.innerHTML = '';
      j.accounts.forEach(function(a){ have[a.id] = true; });
      j.cards.forEach(function(c){ if(!have[c.id]){ var o = el('option', c.name + ' (' + c.id + ')'); o.value = c.id; sel.appendChild(o); } });
      var list = $('accounts'); list.innerHTML = '';
      j.accounts.forEach(function(a){
        var row = el('div', '', 'box row');
        row.appendChild(el('b', a.id));
        row.appendChild(el('span', a.role + ', ' + (a.status === 'active' ? 'active' : 'suspended') + (j.two_step ? ', two-step ' + (a.totp_on ? 'on' : 'off') : '') +
          (a.has_password ? '' : ', no password yet'), 'muted'));
        function btn(text, path, body, then){
          var b = el('button', text, 'ghost'); b.type = 'button';
          b.addEventListener('click', function(){ api('accounts/' + a.id + '/' + path, body || {}).then(function(r){ if(then) then(r); else msg(r.message || 'Done.'); accounts(); }).catch(function(e){ msg(e.message, true); }); });
          row.appendChild(b);
        }
        btn('New setup link', 'setup-link', {}, showLink);
        if(a.status === 'active') btn('Suspend', 'suspend', {reason: 'Suspended on the review page'});
        else btn('Restore', 'restore');
        btn(a.role === 'member' ? 'Make editor' : 'Make member', 'role', {role: a.role === 'member' ? 'editor' : 'member'});
        if(j.two_step && a.totp_on) btn('Turn off two-step', 'two-step-off');
        list.appendChild(row);
      });
    }).catch(function(){ $('accounts-box').hidden = true; });
  }
  $('new-account').addEventListener('submit', function(e){
    e.preventDefault();
    api('accounts', {member_id: $('acc-card').value, role: $('acc-role').value}).then(function(j){ showLink(j); accounts(); })
      .catch(function(err){ msg(err.message, true); });
  });
  function table(caption, heads, rows, empty){
    var box = el('div', null, 'box'), h = el('h3', caption); box.appendChild(h);
    if(!rows.length){ box.appendChild(el('p', empty || 'Nothing counted yet.', 'muted')); return box; }
    var t = el('table'), tr = t.createTHead().insertRow();
    heads.forEach(function(x){ var th = el('th', x); th.scope = 'col'; tr.appendChild(th); });
    var tb = t.createTBody();
    rows.forEach(function(r){ var row = tb.insertRow(); r.forEach(function(v){ row.insertCell().textContent = v == null ? '' : String(v); }); });
    box.tabIndex = 0; box.setAttribute('role', 'region'); box.setAttribute('aria-label', caption); box.appendChild(t); return box;
  }
  function pct(a, b){ return b ? Math.round(100 * a / b) + '%' : ''; }
  var STEP = {opened: 'Opened', started: 'Started', sent: 'Sent', accepted: 'Accepted', rejected: 'Refused', approved: 'Approved',
    'not-approved': 'Not approved', live: 'Live at once', waiting: 'Waiting for an editor', published: 'Published', verified: 'Verified',
    'signed-in': 'Signed in'};
  function stats(){
    api('stats').then(function(j){
      var box = $('stats-box'), out = $('stats'); box.hidden = !j.on; out.innerHTML = '';
      if(!j.on) return;
      var t = j.totals;
      out.appendChild(table('Page views', ['Today', 'Last 7 days', 'Last 30 days'], [[t.today, t.last_7_days, t.last_30_days]]));
      out.appendChild(table('Page views by day (last 30 days)', ['Day', 'Views'], j.by_day.slice().reverse()));
      out.appendChild(table('Page views by week', ['Week starting', 'Views'], j.by_week.slice().reverse()));
      out.appendChild(table('Page views by month', ['Month', 'Views'], j.by_month.slice().reverse()));
      var note = el('p', 'The tables below cover the last 30 days. Times are in UTC.', 'muted'); out.appendChild(note);
      out.appendChild(table('Top pages', ['Page', 'Views'], j.pages));
      out.appendChild(table('Home page views', ['View', 'Times shown'], j.home_views));
      out.appendChild(table('Sites that linked here', ['Site', 'Views'], j.referrers, 'No other site has linked here yet, or visitors arrived directly.'));
      out.appendChild(table('Devices', ['Device', 'Views'], j.devices));
      out.appendChild(table('Forms, step by step', ['Form', 'Step', 'Why refused', 'Count'],
        j.funnels.map(function(f){ return [f[0], STEP[f[1]] || f[1], f[2], f[3]]; })));
      out.appendChild(table('Searches', ['Page', 'Searches', 'Nothing found', 'Share with nothing found'],
        j.searches.map(function(s){ return [s[0], s[1], s[2], pct(s[2], s[1])]; })));
      out.appendChild(table('Filters used in Find opportunities', ['Filter', 'Times'], j.filters));
      out.appendChild(table('Listings opened from a list', ['Listing', 'Opened'], j.opened));
      out.appendChild(table('Apply links followed', ['Listing', 'Clicks'], j.applied));
      out.appendChild(table('Find local help: countries chosen', ['Country', 'Times'], j.help_countries));
      out.appendChild(table('Find local help: services opened', ['Country', 'How', 'Clicks'], j.help_out));
      out.appendChild(table('Start here: paths picked', ['From page', 'To', 'Times'], j.start_paths));
      out.appendChild(table('Links to other sites followed', ['Site', 'Clicks'], j.outbound));
      out.appendChild(table('Script errors in browsers', ['Page', 'Message', 'Where', 'Count'], j.errors, 'No script errors.'));
      out.appendChild(table('Server errors by address', ['Address', 'Status', 'Count'], j.http, 'No errors.'));
      out.appendChild(table('Speed by page and device (milliseconds; layout shift in thousandths)', ['Page', 'Device', 'Measure', 'Median', '3 in 4 under', 'Visits'],
        j.performance));
    }).catch(function(e){ msg(e.message, true); });
  }
  $('stats-csv').addEventListener('click', function(){
    api('stats/csv').then(function(b){
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'altiora-statistics.csv';
      document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }).catch(function(e){ msg(e.message, true); });
  });
  if(pw) start();
})();
