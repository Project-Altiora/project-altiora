(function(){
  var pw = '', $ = function(id){ return document.getElementById(id); };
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
      $('form').innerHTML = ''; j.forms.forEach(function(f){ var o = el('option', f.title + (f.on ? '' : ' (switched off)')); o.value = f.id; $('form').appendChild(o); });
      var mem = $('member'); mem.length = 1; j.members.forEach(function(m){ var o = el('option', m.name); o.value = m.id; mem.appendChild(o); });
      invites(j.invites); load();
    }).catch(function(e){ msg(e.message, true); });
  }
  function invites(list){
    var box = $('invites'); box.innerHTML = '';
    if(!list.length){ box.appendChild(el('p', 'No links yet.', 'muted')); return; }
    var t = el('table'), hr = t.insertRow(); ['Form', 'Member', 'Made', 'Works until', 'Used', ''].forEach(function(x){ hr.appendChild(el('th', x)); });
    list.slice().reverse().forEach(function(v){
      var r = t.insertRow();
      [v.form, v.member_id || '', v.created.slice(0, 10), v.expires.slice(0, 10), v.uses + ' of ' + v.max_uses].forEach(function(x){ r.insertCell().textContent = x; });
      var c = r.insertCell();
      if(v.revoked) c.textContent = 'Switched off';
      else if(new Date(v.expires) < new Date()) c.textContent = 'Expired';
      else { var b = el('button', 'Switch off', 'ghost'); b.addEventListener('click', function(){ api('invites/' + v.ref + '/revoke', {}).then(function(){ msg('Link switched off.'); start(); }); }); c.appendChild(b); }
    });
    box.appendChild(t);
  }
  $('invite').addEventListener('submit', function(e){
    e.preventDefault();
    api('invites', {form: $('form').value, member_id: $('member').value, days: +$('days').value}).then(function(j){
      var box = $('newlink'); box.innerHTML = '';
      var link = location.origin + j.path;
      box.appendChild(el('p', 'New link. It is shown only once, so copy it now:'));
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
      j.submissions.forEach(function(s){ (s.status === 'waiting' ? w : d).appendChild(card(s)); });
      if(!w.children.length) w.appendChild(el('p', 'Nothing is waiting.', 'muted'));
    }).catch(function(e){ msg(e.message, true); });
  }
  function card(s){
    var box = el('div', null, 'box sub'), left = el('div'), right = el('div');
    if(s.files && s.files.photo_full){
      var im = el('img'); im.alt = 'Picture sent with this profile';
      api('submissions/' + s.id + '/file/photo_full').then(function(b){ im.src = URL.createObjectURL(b); });
      left.appendChild(im);
    }
    right.appendChild(el('p', s.form_title + (s.member_id ? ' · ' + s.member_id : '') + ' · received ' + s.received.replace('T', ' ').slice(0, 16) + ' UTC', 'muted'));
    Object.keys(s.values).forEach(function(k){ if(k === 'consent') return; var p = el('div'); p.appendChild(el('b', k)); var v = el('pre', s.values[k] === true ? 'yes' : s.values[k] === false ? 'no' : s.values[k] || '(empty)'); v.dir = 'auto'; p.appendChild(v); right.appendChild(p); });
    right.appendChild(el('p', 'Agreement given: ' + (s.values.consent ? 'yes' : 'no'), 'muted'));
    var row = el('div', null, 'row');
    if(s.status === 'waiting'){
      [['Approve and publish', 'approve', ''], ['Do not publish', 'reject', 'ghost'], ['Delete', 'delete', 'danger']].forEach(function(a){
        var b = el('button', a[0], a[2]); b.addEventListener('click', function(){
          if(a[1] === 'delete' && !confirm('Delete these answers and pictures for good?')) return;
          b.disabled = true; msg('Working\u2026');
          api('submissions/' + s.id + '/' + a[1], {}).then(function(r){ msg(r.message || 'Done.'); load(); }).catch(function(e){ msg(e.message, true); b.disabled = false; });
        }); row.appendChild(b);
      });
    } else {
      row.appendChild(el('span', ({approved: 'Approved', replaced: 'Replaced by newer answers'}[s.status] || 'Not published') + (s.decided ? ' on ' + s.decided.slice(0, 10) : ''), 'muted'));
      var del = el('button', 'Delete', 'ghost'); del.addEventListener('click', function(){ if(confirm('Delete for good?')) api('submissions/' + s.id + '/delete', {}).then(load); }); row.appendChild(del);
    }
    right.appendChild(row); box.appendChild(left); box.appendChild(right);
    return box;
  }
  if(pw) start();
})();
