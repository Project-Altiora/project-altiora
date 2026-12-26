(function(){
  var K = window.AltioraDesk, L = window.AltioraListings, D = K.data, $ = K.$, el = K.el, note = K.note, call = K.call, button = K.button;
  var state = $('state'), form = $('listing'), summary = $('listing-summary'), done = $('done'), READING = 'edit/';
  var draft = null, saveTimer = null, touched = {}, shown = null;
  function gone(r){
    if(r.code === 401){ K.signInFirst(state, '../'); return true; }
    if(r.code !== 200){ note(state, r.odd || !r.code ? 'This page is not available on this copy of the site.' : K.said(r), 'warn'); return true; }
    return false;
  }
  function load(){
    if(D.drafts) return loadDrafts();
    return Promise.all([call('GET', 'listings/mine'), call('GET', 'listings/queue')]).then(function(x){
      if(gone(x[0]) || gone(x[1])) return;
      rows($('mine'), x[0].j.listings, true); rows($('queue'), x[1].j.listings, false);
      state.hidden = true; $('lists').hidden = false;
    });
  }
  function told(text, tone){ note(done, text, tone); done.focus(); return load(); }
  function published(l){ return function(j){ var live = j.listing.status === 'published'; told(live ? 'Published: ' + L.title(l) + '.' : L.title(l) + ': ' + j.message, live ? 'ok' : 'warn'); }; }
  function rows(box, list, mine){
    box.innerHTML = '';
    if(!list.length){ box.appendChild(el('p', mine ? 'You have not added a listing yet.' : 'Nothing is waiting.', 'muted')); return; }
    list.forEach(function(l){ box.appendChild(row(l, mine)); });
  }
  function row(l, mine){
    var r = el('div', '', 'listing-row'), t = K.own(L.title(l)), about = (mine ? 'm-' : 'w-') + l.id, msg = el('p', '', 'small'), btns = el('div', '', 'btns'), shut = l.deadline_state === 'closed';
    r.setAttribute('data-listing', l.id); t.id = about; r.appendChild(t); msg.setAttribute('role', 'status');
    if(mine){ var p = el('p', null, 'small'); p.appendChild(L.badge(l.state)); r.appendChild(p); }
    var dl = L.deadline(l, mine && l.state === 'closed'); if(dl) r.appendChild(dl);
    if(mine && l.state === 'held') r.appendChild(K.own('An editor took it off the site: ' + (l.held_reason || 'no reason was given') + ' You can correct it. It goes back only after an editor releases it.', 'p')).className = 'small';
    else if(l.note) r.appendChild(K.own(l.note, 'p')).className = 'small muted';
    r.appendChild(L.source(l.record.source_url));
    var read = null;
    if(shut && l.status !== 'archived') r.appendChild(el('p', 'This listing is closed.' + (mine ? ' Put in the new deadline when the provider announces it, and it can be published again.' : ' The member who added it, or an editor, can put in the new deadline.'), 'small'));
    if(l.status === 'review' && l.state !== 'held' && !shut){ read = L.verifier(l, {about: about, say: function(x){ msg.textContent = x; }, done: published(l)}); btns.appendChild(read.button); }
    if(mine && l.status !== 'archived') btns.appendChild(L.open(l, 'Edit', '', READING, about));
    r.appendChild(btns); r.appendChild(msg); if(read) r.appendChild(read.panel);
    return r;
  }

  function loadDrafts(){
    return Promise.all([call('GET', 'listings/mine'), call('GET', 'drafts')]).then(function(x){
      if(gone(x[0]) || gone(x[1])) return;
      var n = x[1].j;
      rows($('mine'), x[0].j.listings, true); rows($('queue'), n.waiting, false); draftRows(n.drafts);
      $('taken-part').hidden = !n.taken_down.length; rows($('taken'), n.taken_down, true);
      $('left-part').hidden = !n.left_out.length; leftRows(n.left_out);
      dueRows($('checks'), n.checks_due || [], 'due', 'No 90-day check is due in the next ' + n.soon_days + ' days.', 'Check due by ');
      dueRows($('deadlines'), n.deadlines_soon || [], 'deadline', 'No deadline falls in the next ' + n.soon_days + ' days.', 'Deadline ');
      state.hidden = true; $('lists').hidden = false;
    });
  }
  function leftRows(list){
    var box = $('left'); box.innerHTML = '';
    list.forEach(function(l){
      var r = el('div', '', 'listing-row'), t = K.own(l.title), b = el('div', '', 'btns'); t.id = 'x-' + l.id; r.appendChild(t); r.appendChild(el('p', l.why.join(' '), 'small'));
      b.appendChild(L.open(l, 'Open', '', READING, t.id)); r.appendChild(b); box.appendChild(r);
    });
  }
  function draftRows(list){
    var box = $('drafts'); box.innerHTML = '';
    if(!list.length){ box.appendChild(el('p', 'No drafts. Start one above.', 'muted')); return; }
    list.forEach(function(d){
      var row = el('div', '', 'listing-row');
      var b = el('b', d.record.title || d.record.source_url || 'A new listing'); b.dir = 'auto'; row.appendChild(b);
      var left = Object.keys(d.problems).filter(function(k){ return d.problems[k].length; });
      row.appendChild(el('p', d.complete ? 'Every section is complete. Send it when you are ready.' : 'Still to do: ' + left.map(function(k){ return SECTION[k]; }).join(', ') + '.', 'small'));
      row.appendChild(el('p', 'Last saved ' + d.updated.replace('T', ' ').slice(0, 16) + ' UTC', 'small muted'));
      var btns = el('div', '', 'btns');
      var c = el('button', 'Continue', 'btn small solid'); c.type = 'button'; c.onclick = function(){ openDraft(d); }; btns.appendChild(c);
      var del = el('button', 'Delete the draft', 'btn small'); del.type = 'button';
      del.onclick = function(){
        K.ask({title: 'Delete this draft for good?', yes: 'Delete the draft', no: 'Keep it', hide: [btns], place: function(p){ row.insertBefore(p, btns); },
          run: function(){ return call('POST', 'drafts/' + d.id + '/delete', {}); }, done: function(){ return told('Draft deleted.', 'ok'); }});
      };
      btns.appendChild(del); row.appendChild(btns); box.appendChild(row);
    });
  }
  function dueRows(box, list, key, empty, prefix){
    box.innerHTML = '';
    if(!list.length){ box.appendChild(el('p', empty, 'muted')); return; }
    list.forEach(function(l){
      var row = el('div', '', 'listing-row'), b = el('b', l.title); b.dir = 'auto'; row.appendChild(b);
      row.appendChild(el('p', prefix + (l[key + '_text'] || l[key]) + '.', 'small'));
      row.appendChild(L.source(l.source_url));
      if(key === 'due'){
        b.id = 'due-' + l.id; var msg = el('p', '', 'small'), btns = el('div', '', 'btns'); msg.setAttribute('role', 'status');
        var read = L.verifier(l, {again: true, about: b.id, say: function(x){ msg.textContent = x; }, done: function(j){ told(j.listing.status === 'published' ? 'Checked again: ' + l.title + '. Next check due by ' + K.day(j.listing.next_check_by) + '.' : j.message, j.listing.status === 'published' ? 'ok' : 'warn'); }});
        btns.appendChild(read.button); row.appendChild(btns); row.appendChild(msg); row.appendChild(read.panel);
      }
      box.appendChild(row);
    });
  }
  var SECTION = {what: 'What it is', who: 'Who can apply', dates: 'Dates', costs: 'Costs and money', evidence: 'Evidence'};
  function sectionStatus(d){
    Object.keys(SECTION).forEach(function(k){
      var probs = d.problems[k] || [], p = form.querySelector('[data-section-status="' + k + '"]'), nav = form.querySelector('[data-status-for="' + k + '"]');
      var text = probs.length ? 'To do: ' + probs.join(' ') : 'Complete.';
      if(p){ p.textContent = text; p.className = 'small' + (probs.length ? '' : ' ok-text'); }
      if(nav) nav.textContent = probs.length ? '(' + probs.length + ' to do)' : '(complete)';
    });
  }
  function openDraft(d){
    draft = d; touched = {}; open(d.record);
    $('listing-title').textContent = d.record.title ? 'Draft: ' + d.record.title : 'A new listing';
    sectionStatus(d);
    $('autosave').textContent = 'Saved as a draft. Changes are saved as you go.';
    $('listing-title').focus();
  }
  function saveDraft(){
    clearTimeout(saveTimer); saveTimer = null;
    if(!draft) return Promise.resolve(null);
    var rec = record(); delete rec.id;
    if(!rec.title) delete rec.title;
    $('autosave').textContent = 'Saving\u2026';
    return call('POST', 'drafts/' + draft.id, {record: rec, sections: Object.keys(touched)}).then(function(r){
      if(r.code !== 200){ $('autosave').textContent = 'Not saved. ' + K.said(r) + ' Your changes are still here.'; return null; }
      draft = r.j.draft; sectionStatus(draft);
      $('autosave').textContent = 'Saved at ' + new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}) + '.';
      return draft;
    });
  }
  if(D.drafts){
    form.addEventListener('input', function(e){
      if(!draft) return;
      var sec = e.target.closest('[data-section]'); if(sec) touched[sec.dataset.section] = true;
      clearTimeout(saveTimer); saveTimer = setTimeout(saveDraft, 1200);
    });
    form.addEventListener('change', function(e){ if(draft && e.target.name !== 'verify'){ clearTimeout(saveTimer); saveTimer = setTimeout(saveDraft, 300); } });
    $('save-draft').onclick = function(){ K.hold([this], saveDraft()); };
    $('start').addEventListener('submit', function(e){
      e.preventDefault();
      var s = $('start-summary'), err = $('s-address-err'), a = this.elements.address.value.trim(); s.hidden = true; err.hidden = true;
      K.hold(K.buttons(this), call('POST', 'drafts', {address: a})).then(function(r){
        if(r.code !== 200){ s.textContent = K.said(r); s.hidden = false; err.textContent = (r.j.fields || {}).address || ''; err.hidden = !err.textContent; $('s-address').focus(); return; }
        $('start').reset(); openDraft(r.j.draft); loadDrafts();
      });
    });
  }

  function f(n){ return form.elements[n]; }
  function codes(s){ return (s || '').toUpperCase().split(/[\s,;]+/).filter(Boolean); }
  function open(r){
    if(!r){ draft = null; if(D.drafts){ $('autosave').textContent = ''; [].forEach.call(form.querySelectorAll('[data-section-status],[data-status-for]'), function(x){ x.textContent = ''; }); } }
    form.reset(); summary.hidden = true; done.hidden = true; closeView();
    if(r) setDraftFields(r); else $('listing-title').textContent = 'Add a listing';
    form.hidden = false; f('title').focus();
  }
  function setDraftFields(r){
    var d = (r.dates || {}).deadline;
    ['title', 'summary', 'type', 'apply_url', 'source_url', 'format'].forEach(function(k){ if(r[k] != null) f(k).value = r[k]; });
    if(r.provider){ f('provider.name').value = r.provider.name || ''; f('provider.url').value = r.provider.url || ''; }
    if(r.location) f('location.countries').value = (r.location.countries || []).join(', ');
    if(r.audience){ f('audience.age_min').value = r.audience.age_min || ''; f('audience.age_max').value = r.audience.age_max || ''; }
    ['residence', 'nationality'].forEach(function(k){ if(r[k]){ f(k + '.mode').value = r[k].mode || 'unknown'; f(k + '.countries').value = (r[k].countries || []).join(', '); } });
    if(r.dates){ f('deadline_kind').value = d ? 'date' : (r.dates.rolling ? 'rolling' : 'none'); if(d){ f('deadline.date').value = d.date || ''; f('deadline.time').value = d.time || ''; f('deadline.tz').value = d.tz || ''; } }
    Object.keys(r.costs || {}).forEach(function(k){ if(f('costs.' + k)) f('costs.' + k).value = r.costs[k].status; });
    if(f('payment')) f('payment').value = r.payment || '';
    if(r.funding) f('funding.type').value = r.funding.type || 'unknown';
    if(r.fee_waiver) f('fee_waiver.available').value = r.fee_waiver.available || 'unknown';
    (r.evidence || []).slice(0, 4).forEach(function(e, i){ f('ev' + i + '.fact').value = e.fact || ''; f('ev' + i + '.quote').value = e.quote || ''; f('ev' + i + '.url').value = e.url || ''; });
  }
  function record(){
    var kept = draft ? JSON.parse(JSON.stringify(draft.record)) : {}, r = Object.assign({interests: [], languages: [], accessibility: null, commitment: '', editor_notes: ''}, kept);
    ['title', 'summary', 'type', 'apply_url', 'source_url', 'format'].forEach(function(k){ r[k] = f(k).value.trim(); });
    delete r.id;
    r.provider = {name: f('provider.name').value.trim(), url: f('provider.url').value.trim() || null};
    r.location = Object.assign({city: '', notes: ''}, r.location || {}, {countries: codes(f('location.countries').value)});
    var num = function(n){ var v = parseInt(K.digits(f(n).value), 10); return isNaN(v) ? null : v; };
    r.audience = Object.assign({stages: [], notes: ''}, r.audience || {}, {age_min: num('audience.age_min'), age_max: num('audience.age_max')});
    ['residence', 'nationality'].forEach(function(k){ r[k] = Object.assign({notes: ''}, r[k] || {}, {mode: f(k + '.mode').value, countries: codes(f(k + '.countries').value)}); });
    var kind = f('deadline_kind').value, dates = Object.assign({opens: null, starts: null, ends: null, notes: ''}, r.dates || {});
    dates.deadline = kind === 'date' ? {date: K.digits(f('deadline.date').value).trim(), time: K.digits(f('deadline.time').value).trim() || '23:59', tz: f('deadline.tz').value.trim()} : null;
    dates.rolling = kind === 'rolling';
    r.dates = dates;
    var costs = r.costs || {};
    [].forEach.call(form.querySelectorAll('select[name^="costs."]'), function(s){ var k = s.name.slice(6); costs[k] = Object.assign({notes: ''}, costs[k] || {}, {status: s.value}); });
    r.costs = costs; if(f('payment')) r.payment = f('payment').value.trim();
    r.funding = Object.assign({covers: [], paid_as: 'unknown', notes: ''}, r.funding || {}, {type: f('funding.type').value});
    r.fee_waiver = Object.assign({notes: ''}, r.fee_waiver || {}, {available: f('fee_waiver.available').value});
    r.evidence = [0, 1, 2, 3].map(function(i){ return {fact: f('ev' + i + '.fact').value.trim(), quote: f('ev' + i + '.quote').value.trim(), url: f('ev' + i + '.url').value.trim()}; })
      .filter(function(e){ return e.fact || e.quote || e.url; }).concat((kept.evidence || []).slice(4));
    return r;
  }
  function closeView(){ shown = null; f('verify').checked = false; $('as-shown').hidden = true; $('as-shown-view').innerHTML = $('as-shown-notes').innerHTML = ''; }
  $('show-it').onclick = function(){
    var rec = record();
    return K.hold([this], call('POST', 'listings/preview', {record: rec, marks: false}).then(function(r){
      if(r.code !== 200){ note(summary, K.said(r), 'bad'); summary.focus(); return; }
      var notes = $('as-shown-notes'); closeView(); summary.hidden = true;
      $('as-shown-view').innerHTML = r.j.html; $('as-shown').hidden = false;
      if(r.j.problems.length){ var ul = el('ul', null, 'notice bad'); r.j.problems.forEach(function(p){ ul.appendChild(el('li', p.text)); }); notes.appendChild(el('p', 'These need a change before it can be sent:')); notes.appendChild(ul); }
      else { shown = {text: JSON.stringify(rec), flags: r.j.flags.length ? L.flagsBox(r.j.flags, r.j.editor) : null}; if(shown.flags) notes.appendChild(shown.flags.box); }
      $('verify-box').hidden = !shown || r.j.closed; if(r.j.closed) notes.appendChild(el('p', 'The deadline has passed, so it cannot be published.', 'notice warn'));
      $('as-shown-h').focus();
    }));
  };
  form.addEventListener('input', function(e){ if(shown && !e.target.closest('#as-shown') && JSON.stringify(record()) !== shown.text) closeView(); });
  form.addEventListener('change', function(e){ if(shown && !e.target.closest('#as-shown') && JSON.stringify(record()) !== shown.text) closeView(); });
  $('cancel').onclick = function(){
    function shut(){ form.hidden = true; draft = null; closeView(); return load(); }
    function leave(){
      K.ask({title: 'Close without saving?', text: 'What you typed since the last save will be thrown away.', yes: 'Throw it away', no: 'Keep writing', hide: [$('send-row')],
        place: function(p){ $('send-row').parentNode.insertBefore(p, $('send-row')); }, run: function(){ return null; }, done: shut});
    }
    if(draft){ K.hold([this], saveDraft()).then(function(ok){ if(ok) shut(); else leave(); }); return; }
    if(f('title').value.trim() || f('summary').value.trim() || f('source_url').value.trim()) leave(); else shut();
  };
  window.addEventListener('beforeunload', function(e){ if(!form.hidden && (draft ? saveTimer : f('title').value.trim())){ e.preventDefault(); e.returnValue = ''; } });
  form.addEventListener('submit', function(e){
    e.preventDefault(); summary.hidden = true;
    var verify = !!shown && f('verify').checked, rec = record(), sure = {verify: verify, confirm: verify, accept_flags: shown && shown.flags ? shown.flags.accepted() : []};
    var send = draft ? saveDraft().then(function(d){ return d ? call('POST', 'drafts/' + d.id + '/submit', sure) : {code: 0, j: {error: 'The draft was not saved, so nothing was sent. Try again.'}}; })
                     : call('POST', 'listings', Object.assign({record: rec}, sure));
    K.hold(K.buttons(form), send).then(function(r){
      if(r.code === 200){ form.hidden = true; draft = null; closeView(); return told(r.j.message, r.j.listing.status === 'published' ? 'ok' : 'warn'); }
      note(summary, K.said(r), 'bad'); summary.focus(); return null;
    });
  });
  if($('add')) $('add').onclick = function(){ open(null); };
  load();
})();
