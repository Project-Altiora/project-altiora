/* The editors' queue: reports, waiting profile changes and pictures, listings waiting (verify or archive), archived listings
   and every earlier version of a listing, and hiding or restoring profiles. */
(function(){
  var D = JSON.parse(document.getElementById('page-data').textContent);
  var $ = function(id){ return document.getElementById(id); };
  var state = $('state'), msg = $('msg');
  function note(el, text, tone){ el.className = 'notice' + (tone ? ' ' + tone : ''); el.textContent = text; el.hidden = false; }
  function call(method, path, body){
    return fetch(D.api + path, {method: method, cache: 'no-store', credentials: 'same-origin', headers: {'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body)}).then(function(r){
      return r.json().then(function(j){ return {code: r.status, j: j}; });
    });
  }
  function el(tag, text, cls){ var e = document.createElement(tag); if(text) e.textContent = text; if(cls) e.className = cls; return e; }
  function button(text, fn, cls, about){
    var b = el('button', text, 'btn small' + (cls ? ' ' + cls : '')); b.type = 'button'; b.onclick = fn;
    if(about) b.setAttribute('aria-describedby', about);
    return b;
  }
  function act(path, body){
    return call('POST', path, body || {}).then(function(r){ note(msg, r.j.message || r.j.error || 'Done.', r.code === 200 ? 'ok' : 'bad'); load(); });
  }

  function load(){
    call('GET', 'editor/queue').then(function(r){
      if(r.code === 401){ state.innerHTML = 'Please <a href="../">sign in</a> first.'; state.className = 'notice warn'; return; }
      if(r.code !== 200){ note(state, r.j.error, 'warn'); return; }
      render(r.j); state.hidden = true; $('queue').hidden = false;
    }).catch(function(){ note(state, 'This page is not available on this copy of the site.', 'warn'); });
  }
  function empty(box, text){ box.appendChild(el('p', text, 'muted')); }
  function render(q){
    var rep = $('reports'), pro = $('profiles'), lis = $('listings'), arc = $('archived'), sel = $('e-member');
    rep.innerHTML = ''; pro.innerHTML = ''; lis.innerHTML = ''; arc.innerHTML = '';
    if(!q.reports.length) empty(rep, 'No open reports.');
    q.reports.forEach(function(x){
      var row = el('div', '', 'listing-row');
      row.appendChild(el('b', ({profile: 'Profile: ', listing: 'Listing: ', contact: 'Contact request: '}[x.kind] || '') + x.target));
      row.appendChild(el('p', x.reason, 'small'));
      var b = el('div', '', 'btns'); b.appendChild(button('Close the report', function(){ act('editor/reports/' + x.id + '/close'); }));
      row.appendChild(b); rep.appendChild(row);
    });
    if(!q.profiles_waiting.length) empty(pro, 'Nothing is waiting.');
    q.profiles_waiting.forEach(function(s){
      var row = el('div', '', 'listing-row'), v = s.values || {}, cur = s.current || {};
      row.appendChild(el('b', (v.name || s.member_id) + ' (' + s.member_id + ')'));
      ['statement', 'bio'].forEach(function(k){
        if(v[k] && v[k] !== cur[k]) row.appendChild(el('p', (k === 'statement' ? 'New statement: ' : 'New introduction: ') + v[k], 'small'));
      });
      if(v.activities && JSON.stringify(v.activities) !== JSON.stringify(cur.activities || [])) row.appendChild(el('p', 'Activities: ' + v.activities.join(', '), 'small'));
      var links = ((v.contact || {}).links || []).filter(function(l){ return l.show; });
      if(links.length) row.appendChild(el('p', 'Links: ' + links.map(function(l){ return l.url; }).join(', '), 'small'));
      if(s.files && s.files.photo_full){
        var img = el('img'); img.src = D.api + 'editor/submissions/' + s.id + '/file/photo_full'; img.alt = 'The new picture';
        img.width = 160; img.height = 160; img.style.borderRadius = '50%'; row.appendChild(img);
      }
      var b = el('div', '', 'btns');
      b.appendChild(button('Approve and publish', function(){ act('editor/submissions/' + s.id + '/approve'); }, 'solid'));
      b.appendChild(button('Do not publish', function(){ act('editor/submissions/' + s.id + '/reject'); }));
      row.appendChild(b); pro.appendChild(row);
    });
    if(!q.listings_waiting.length) empty(lis, 'No listings are waiting.');
    q.listings_waiting.forEach(function(l){ lis.appendChild(listingRow(l, false)); });
    if(!q.listings_archived.length) empty(arc, 'No listings are archived.');
    q.listings_archived.forEach(function(l){ arc.appendChild(listingRow(l, true)); });
    var keep = sel.value; sel.innerHTML = '';
    q.cards.forEach(function(c){ var o = el('option', c.name + ' (' + c.id + ')'); o.value = c.id; sel.appendChild(o); });
    if(keep) sel.value = keep;
  }

  var STATUS = {review: 'waiting', published: 'live', archived: 'archived'};
  var ACTION = {added: 'it was added', edited: 'it was edited', verified: 'a member verified it', imported: 'it was imported',
    'hidden-by-check': 'the daily check took it off the site', 'editor-hide': 'an editor hid it', 'editor-archive': 'an editor archived it',
    'editor-restore': 'an editor brought back an earlier version'};
  var PART = {title: 'title', summary: 'summary', type: 'kind', provider: 'provider', apply_url: 'where to apply', source_url: 'the page checked',
    format: 'format', location: 'place', audience: 'ages', residence: 'where applicants may live', nationality: 'nationality', dates: 'dates',
    costs: 'costs', funding: 'funding', fee_waiver: 'fee waiver', evidence: 'evidence', interests: 'interests', languages: 'languages',
    accessibility: 'accessibility', commitment: 'commitment', editor_notes: 'editor notes'};
  function when(iso){ return iso.replace('T', ' ').slice(0, 16) + ' UTC'; }
  function told(text, tone){
    var box = $('listings-msg'), n = el('p', text, 'notice' + (tone ? ' ' + tone : ''));
    n.tabIndex = -1; box.innerHTML = ''; box.appendChild(n); n.focus();
  }
  function problems(j){ return j.problems && j.problems.length ? ' (' + j.problems.join('; ') + ')' : ''; }
  function deadline(l){
    if(!l.deadline_text) return null;
    var dl = el('p', 'Deadline: ' + l.deadline_text + (l.deadline_state === 'closed' ? '. It has passed.' : '.'), 'small');
    if(l.deadline_state === 'soon' || l.deadline_state === 'closed'){
      var badge = el('span', l.deadline_state === 'soon' ? 'Closing soon' : 'Closed', 'badge ' + (l.deadline_state === 'soon' ? 'soon' : 'bad'));
      dl.insertBefore(document.createTextNode(' '), dl.firstChild); dl.insertBefore(badge, dl.firstChild);
    }
    return dl;
  }

  function listingRow(l, archived){
    var r = l.record, row = el('div', '', 'listing-row'), about = 'l-' + l.id;
    row.setAttribute('data-listing', l.id);
    var t = el('b', r.title); t.id = about; t.dir = 'auto'; row.appendChild(t);
    if(archived) row.appendChild(el('p', 'Archived ' + when(l.updated) + '.', 'small'));
    var dl = deadline(l); if(dl) row.appendChild(dl);
    if(l.note) row.appendChild(el('p', l.note, 'small muted'));
    var a = el('a', 'Open the provider\u2019s page'); a.href = r.source_url; a.rel = 'noopener noreferrer'; a.target = '_blank'; row.appendChild(a);
    var msg = el('p', '', 'small'); msg.setAttribute('aria-live', 'polite'); msg.setAttribute('data-row-msg', '');
    var say = function(text){ msg.textContent = text; };
    var list = el('div', '', 'listing-rows'); list.id = 'v-' + l.id; list.hidden = true; list.setAttribute('data-versions-list', '');
    var btns = el('div', '', 'btns'), hideable = [btns];
    if(archived){
      btns.appendChild(button('Bring back to waiting', function(){ bringBack(l, say); }, 'solid', about));
    } else {
      var label = el('label', '', 'check'), tick = document.createElement('input'); tick.type = 'checkbox';
      label.appendChild(tick); label.appendChild(document.createTextNode(' I opened this page today and it says what the listing says.'));
      tick.addEventListener('change', function(){ if(tick.checked) say(''); });
      row.appendChild(label); hideable.push(label);
      btns.appendChild(button('Verify and publish', function(){ verify(l, tick, say); }, 'solid', about));
    }
    var vb = button('Earlier versions', function(){ versions(l, vb, list, say); }, '', about);
    vb.setAttribute('aria-expanded', 'false'); vb.setAttribute('aria-controls', list.id); btns.appendChild(vb);
    if(!archived){
      var ab = button('Archive', function(){ askArchive(l, row, hideable, ab, say); }, '', about);
      btns.appendChild(ab);
    }
    row.appendChild(btns); row.appendChild(msg); row.appendChild(list);
    return row;
  }

  function verify(l, tick, say){
    if(!tick.checked){ say('Tick the box first.'); return; }
    say('');
    call('POST', 'listings/' + l.id + '/verify', {confirm: true, version: l.version}).then(function(r){
      if(r.code === 200){
        var live = r.j.listing.status === 'published';
        told(live ? 'Published: ' + l.record.title + '.' : l.record.title + ': ' + r.j.message, live ? 'ok' : 'warn');
        load(); return;
      }
      say((r.j.error || 'Not verified.') + problems(r.j));
    }).catch(function(){ say('The connection failed. Nothing was changed.'); });
  }

  function askArchive(l, row, hideable, ab, say){
    var name = '\u201c' + l.record.title + '\u201d';
    var panel = el('div', '', 'notice warn'), q = el('p'), b = el('div', '', 'btns');
    panel.setAttribute('data-confirm', ''); panel.setAttribute('role', 'group');
    q.id = 'c-' + l.id; q.tabIndex = -1; panel.setAttribute('aria-labelledby', q.id);
    q.appendChild(el('b', 'Archive ' + name + '?'));
    q.appendChild(document.createTextNode(' It leaves the waiting list, so no member can verify it, and it stays off the site. You can bring it back from Archived listings.'));
    function close(){ panel.remove(); hideable.forEach(function(x){ x.hidden = false; }); ab.focus(); }
    var yes = button('Archive ' + name, function(e){
      if(e && e.detail > 1) return;
      yes.disabled = true;
      call('POST', 'editor/listings/' + l.id + '/archive', {confirm: l.id, reason: 'Archived by an editor.'}).then(function(r){
        if(r.code === 200){ told('Archived: ' + l.record.title + '. It is under Archived listings, where you can bring it back.', 'ok'); load(); return; }
        close(); say(r.j.error || 'Not archived.');
      }).catch(function(){ close(); say('The connection failed. Nothing was changed.'); });
    }, 'solid');
    b.appendChild(button('Keep it waiting', close)); b.appendChild(yes);
    panel.appendChild(q); panel.appendChild(b);
    panel.addEventListener('keydown', function(e){ if(e.key === 'Escape'){ e.preventDefault(); close(); } });
    hideable.forEach(function(x){ x.hidden = true; });
    row.insertBefore(panel, hideable[hideable.length - 1]);
    say(''); q.focus();
  }

  function restore(l, hid, say){
    return call('POST', 'editor/listings/' + l.id + '/restore', {history_id: hid}).then(function(r){
      if(r.code === 200){ told(l.record.title + ' is back in Listings waiting. It goes live once a member verifies it.', 'ok'); load(); return; }
      say((r.j.error || 'Not brought back.') + problems(r.j));
    }).catch(function(){ say('The connection failed. Nothing was changed.'); });
  }
  function bringBack(l, say){
    call('GET', 'editor/listings/' + l.id + '/history').then(function(r){
      if(r.code !== 200){ say(r.j.error || 'The earlier versions could not be read.'); return; }
      if(!r.j.history.length){ say('No earlier version of this listing is kept, so it cannot be brought back here.'); return; }
      restore(l, r.j.history[0].id, say);
    }).catch(function(){ say('The connection failed. Nothing was changed.'); });
  }
  function versions(l, vb, list, say){
    if(vb.getAttribute('aria-expanded') === 'true'){ list.hidden = true; vb.setAttribute('aria-expanded', 'false'); return; }
    call('GET', 'editor/listings/' + l.id + '/history').then(function(r){
      if(r.code !== 200){ say(r.j.error || 'The earlier versions could not be read.'); return; }
      list.innerHTML = '';
      list.appendChild(el('p', r.j.history.length ? 'A version you bring back waits for a member to verify it before it goes live.'
                                                  : 'No earlier versions are kept.', 'small muted'));
      r.j.history.forEach(function(x){ list.appendChild(versionRow(l, x, r.j.current.record, say)); });
      list.hidden = false; vb.setAttribute('aria-expanded', 'true');
    }).catch(function(){ say('The connection failed.'); });
  }
  function versionRow(l, x, now, say){
    var r = x.record, row = el('div', '', 'listing-row');
    var t = el('b', 'Version ' + x.version + ': ' + (r.title || l.id)); t.dir = 'auto'; row.appendChild(t);
    row.appendChild(el('p', 'Was ' + (STATUS[x.status] || x.status) + '. Replaced ' + when(x.at) + ', when ' + (ACTION[x.action] || 'it changed') + '.', 'small'));
    var diff = Object.keys(PART).filter(function(k){ return JSON.stringify(r[k]) !== JSON.stringify(now[k]); });
    row.appendChild(el('p', diff.length ? 'Differs from the listing now in: ' + diff.map(function(k){ return PART[k]; }).join(', ') + '.'
                                        : 'Same words as the listing now.', 'small muted'));
    var b = el('div', '', 'btns');
    b.appendChild(button('Bring back version ' + x.version, function(){ restore(l, x.id, say); }));
    row.appendChild(b);
    return row;
  }

  var hide = $('hide');
  [].forEach.call(hide.querySelectorAll('[data-act]'), function(b){
    b.onclick = function(){
      var who = $('e-member').value, field = $('e-field').value, what = b.getAttribute('data-act');
      if(what === 'history') return history(who);
      act('editor/profiles/' + who + '/' + what, field ? {field: field} : {});
    };
  });
  function history(who){
    var box = $('history'); box.innerHTML = '';
    call('GET', 'editor/profiles/' + who + '/history').then(function(r){
      if(r.code !== 200 || !r.j.history.length){ empty(box, 'No earlier versions.'); return; }
      r.j.history.forEach(function(x){
        var row = el('div', '', 'listing-row');
        row.appendChild(el('b', x.at.replace('T', ' ').slice(0, 16) + ' UTC'));
        row.appendChild(el('p', x.record.statement || '', 'small'));
        var b = el('div', '', 'btns'); b.appendChild(button('Restore these words', function(){ act('editor/profiles/' + who + '/restore', {history_id: x.id}); }));
        row.appendChild(b); box.appendChild(row);
      });
    });
  }
  load();
})();
