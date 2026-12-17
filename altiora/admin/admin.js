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
      formChosen(); invites(j.invites); load();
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
      var o = el('option', c.name + (c.scholar_name && c.scholar_name !== c.name ? ' (' + c.scholar_name + ')' : '') + (c.live ? ' \u00b7 has a live profile' : '') + ((s.name_matches || []).indexOf(c.id) >= 0 ? ' \u00b7 same name' : ''));
      o.value = c.id; sel.appendChild(o);
    });
    var add = el('option', 'Add as a new member'); add.value = 'new'; sel.appendChild(add);
    box.appendChild(lab); box.appendChild(sel);
    return [box, sel];
  }
  function card(s, cards){
    var box = el('div', null, 'box sub'), left = el('div'), right = el('div'), pick = null;
    if(s.files && s.files.photo_full){
      var im = el('img'); im.alt = 'Picture sent with this profile';
      api('submissions/' + s.id + '/file/photo_full').then(function(b){ im.src = URL.createObjectURL(b); });
      left.appendChild(im);
    }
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
  if(pw) start();
})();
