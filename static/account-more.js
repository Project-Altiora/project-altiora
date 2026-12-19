(function(){
  var D = JSON.parse(document.getElementById('page-data').textContent);
  var $ = function(id){ return document.getElementById(id); };
  var base = D.page === 'account' ? D.api.replace(/account\/$/, '') : D.api;
  function call(method, path, body){
    return fetch(base + path, {method: method, cache: 'no-store', credentials: 'same-origin', headers: {'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body)}).then(function(r){
      var ct = r.headers.get('Content-Type') || '';
      if(ct.indexOf('application/json') < 0) throw new Error('no-server');
      return r.json().then(function(j){ return {code: r.status, j: j}; });
    });
  }
  function note(e, text, tone){ e.className = 'notice' + (tone ? ' ' + tone : ''); e.textContent = text; e.hidden = false; }
  function el(tag, text, cls){ var e = document.createElement(tag); if(text) e.textContent = text; if(cls) e.className = cls; return e; }
  function button(text, fn, cls){ var b = el('button', text, 'btn small' + (cls ? ' ' + cls : '')); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function day(iso){ return (iso || '').slice(0, 10); }
  function table(caption, head, rows){
    var wrap = el('div', '', 'table-wrap'), t = el('table', '', 'compare'), c = el('caption', caption, 'sr-only'), tr = el('tr');
    wrap.tabIndex = 0; wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-label', caption);
    t.appendChild(c);
    head.forEach(function(x){ var th = el('th', x); th.scope = 'col'; tr.appendChild(th); });
    var thead = el('thead'); thead.appendChild(tr); t.appendChild(thead);
    var tb = el('tbody');
    rows.forEach(function(r){ var row = el('tr'); r.forEach(function(x){ row.appendChild(el('td', String(x))); }); tb.appendChild(row); });
    t.appendChild(tb); wrap.appendChild(t); return wrap;
  }

  var WORDS = {
    profile_approved: 'Your profile change is live on the team page.',
    profile_rejected: 'An editor did not publish your profile change. The team page shows the earlier version.',
    picture_approved: 'Your new picture is live on the team page.',
    picture_rejected: 'An editor did not publish your new picture. Your earlier picture stays.',
    listing_recheck: 'A listing you added was taken off the site until it is checked again.',
    reported: 'Someone reported something of yours. An editor will look at it; you do not need to do anything.',
    queue_waiting: 'Something waits in the editors\u2019 queue.'
  };

  function inbox(){
    var state = $('state'), list = $('items'), msg = $('msg');
    call('GET', 'account/inbox').then(function(r){
      if(r.code === 401){ state.innerHTML = 'Please <a href="../">sign in</a> first.'; state.className = 'notice warn'; return; }
      if(r.code !== 200){ note(state, r.j.error, 'warn'); return; }
      state.hidden = true; $('inbox').hidden = false; list.innerHTML = '';
      var items = r.j.items;
      $('inbox-count').textContent = items.length ? (r.j.unread === 1 ? '1 new message.' : r.j.unread + ' new messages.') : '';
      if(!items.length) list.appendChild(el('p', 'Nothing here yet.', 'muted'));
      items.forEach(function(it){
        var row = el('article', '', 'listing-row'), top = el('p', '', 'small muted');
        top.textContent = day(it.created);
        if(!it.read){ top.appendChild(document.createTextNode(' ')); top.appendChild(el('span', 'New', 'badge review')); }
        row.appendChild(top);
        if(it.kind === 'contact_request'){
          if(!it.contact){ row.appendChild(el('p', 'A contact request that was deleted.', 'muted')); list.appendChild(row); return; }
          var h = el('h2', '', 'h3'); h.appendChild(document.createTextNode('Contact request from '));
          var nm = el('bdi', it.contact.name); h.appendChild(nm); row.appendChild(h);
          var m = el('p', it.contact.message); m.dir = 'auto'; m.style.whiteSpace = 'pre-wrap'; row.appendChild(m);
          var out = el('p', '', 'small'); out.setAttribute('aria-live', 'polite');
          var b = el('div', '', 'btns');
          b.appendChild(button('Show their reply address', function(e){
            call('GET', 'account/contacts/' + it.contact.id + '/reply-email').then(function(x){
              if(x.code !== 200 || !x.j.email){ out.textContent = x.j.error || 'The address cannot be shown.'; return; }
              out.textContent = 'Reply to: '; var a = el('a', x.j.email); a.href = 'mailto:' + x.j.email; out.appendChild(a); e.target.hidden = true; a.focus();
            });
          }, 'solid'));
          b.appendChild(button('Report', function(){ call('POST', 'account/contacts/' + it.contact.id + '/report', {}).then(function(x){ note(msg, x.j.message || x.j.error, x.code === 200 ? 'ok' : 'bad'); inbox(); }); }));
          b.appendChild(button('Delete', function(){ call('POST', 'account/contacts/' + it.contact.id + '/delete', {}).then(function(x){ note(msg, x.j.message || x.j.error, x.code === 200 ? 'ok' : 'bad'); inbox(); }); }));
          row.appendChild(b); row.appendChild(out);
        } else {
          row.appendChild(el('p', WORDS[it.kind] || 'An update about your account.'));
          if(it.note){ var n = el('p', it.note, 'small'); n.dir = 'auto'; row.appendChild(n); }
          if(it.kind === 'listing_recheck'){ var a = el('a', 'Open your listings'); a.href = '../listings/'; row.appendChild(a); }
          if(it.kind === 'queue_waiting'){ var q = el('a', 'Open the editors\u2019 queue'); q.href = '../editor/'; row.appendChild(q); }
        }
        list.appendChild(row);
      });
      if(r.j.unread) call('POST', 'account/inbox/read', {all: true});
    }).catch(function(){ note(state, 'This page is not available on this copy of the site. The site server is not running here.', 'warn'); });
  }

  function numbers(){
    var box = $('numbers-box');
    if(!box) return;
    call('GET', 'account/stats').then(function(r){
      box.innerHTML = '';
      if(r.code !== 200){ box.appendChild(el('p', r.j.error || 'Your numbers cannot be shown right now.', 'muted')); return; }
      var w = r.j.weeks || [];
      box.appendChild(table('Your card on the team page, by week', ['Week starting', 'Card opened', 'Email shown'],
        w.slice().reverse().map(function(x){ return [x[0], x[1], x[2]]; })));
      if((r.j.links || []).length) box.appendChild(table('Your links opened', ['Link', 'Opened'], r.j.links));
      if((r.j.listings || []).length) box.appendChild(table('Your listings, last 12 weeks', ['Listing', 'Page views', 'Opened from a list', 'Apply pressed'],
        r.j.listings.map(function(l){ return [l.id, l.views, l.opened, l.apply]; })));
    }).catch(function(){ box.innerHTML = ''; box.appendChild(el('p', 'Your numbers cannot be shown right now.', 'muted')); });
  }

  function contactSettings(me){
    var f = $('contact-settings');
    if(!f || !me.contact) return;
    f.elements.requests.checked = !!me.contact.requests;
    if(f.elements.adult) f.elements.adult.checked = !!me.contact.adult;
  }
  var cf = $('contact-settings');
  if(cf) cf.addEventListener('submit', function(e){
    e.preventDefault();
    var s = $('contact-summary'), done = $('contact-done'), err = cf.querySelector('[data-error-for="adult"]');
    s.hidden = true; done.hidden = true; if(err){ err.hidden = true; err.textContent = ''; }
    var body = {requests: cf.elements.requests.checked, adult: cf.elements.adult ? cf.elements.adult.checked : false};
    call('POST', 'account/contact-settings', body).then(function(r){
      if(r.code === 200){ note(done, r.j.message, 'ok'); done.focus(); return; }
      if(err && (r.j.fields || {}).adult){ err.textContent = r.j.fields.adult; err.hidden = false; cf.elements.adult.setAttribute('aria-invalid', 'true'); }
      s.textContent = r.j.error || 'Nothing was changed.'; s.hidden = false; s.focus();
    }).catch(function(){ s.textContent = 'The connection failed. Nothing was changed.'; s.hidden = false; s.focus(); });
  });

  function account(){
    call('GET', 'account/me').then(function(r){
      if(r.code !== 200) return;
      var u = $('unread');
      if(u){ u.textContent = r.j.unread ? String(r.j.unread) : ''; u.hidden = !r.j.unread;
             $('inbox-link').setAttribute('aria-label', r.j.unread ? 'Inbox, ' + r.j.unread + ' new' : 'Inbox'); }
      contactSettings(r.j);
      numbers();
    }).catch(function(){});
  }

  function editorContacts(){
    var box = $('contacts'), msg = $('msg');
    if(!box) return;
    call('GET', 'editor/queue').then(function(r){
      if(r.code !== 200) return;
      box.innerHTML = '';
      var list = r.j.contacts || [];
      if(!list.length) box.appendChild(el('p', 'No contact requests are waiting.', 'muted'));
      list.forEach(function(c){
        var row = el('div', '', 'listing-row'), h = el('b', '');
        h.appendChild(el('bdi', c.sender_name)); h.appendChild(document.createTextNode(' to ' + c.member_id + (c.status === 'reported' ? ' (reported by the member)' : '')));
        row.appendChild(h);
        var m = el('p', c.message, 'small'); m.dir = 'auto'; m.style.whiteSpace = 'pre-wrap'; row.appendChild(m);
        var b = el('div', '', 'btns');
        function act(what){ call('POST', 'editor/contacts/' + c.id + '/' + what, {}).then(function(x){ note(msg, x.j.message || x.j.error, x.code === 200 ? 'ok' : 'bad'); editorContacts(); }); }
        if(c.status === 'screening') b.appendChild(button('Pass it on', function(){ act('release'); }, 'solid'));
        b.appendChild(button(c.status === 'screening' ? 'Do not pass it on' : 'Delete it', function(){ act('drop'); }));
        row.appendChild(b); box.appendChild(row);
      });
    }).catch(function(){});
  }

  if(D.page === 'inbox') return inbox();
  if($('contacts')) return editorContacts();
  var me = $('me');
  if(!me) return;
  var seen = false;
  function check(){ if(!me.hidden && !seen){ seen = true; account(); } else if(me.hidden) seen = false; }
  new MutationObserver(check).observe(me, {attributes: true, attributeFilter: ['hidden']});
  check();
})();
