/* Listings members add and verify themselves. Builds the same record as a file in content/opportunities/, and
   the server checks it by the same rules before it is saved. */
(function(){
  var D = JSON.parse(document.getElementById('page-data').textContent);
  var $ = function(id){ return document.getElementById(id); };
  var state = $('state'), form = $('listing'), summary = $('listing-summary'), done = $('done'), editing = null;
  function note(el, msg, tone){ el.className = 'notice' + (tone ? ' ' + tone : ''); el.textContent = msg; el.hidden = false; }
  function call(method, path, body){
    return fetch(D.api + path, {method: method, cache: 'no-store', credentials: 'same-origin', headers: {'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body)}).then(function(r){
      return r.json().then(function(j){ return {code: r.status, j: j}; });
    });
  }
  function el(tag, text, cls){ var e = document.createElement(tag); if(text) e.textContent = text; if(cls) e.className = cls; return e; }
  var LABEL = {published: 'Live', review: 'Waiting for a member to verify', archived: 'Archived by an editor'};

  function load(){
    Promise.all([call('GET', 'listings/mine'), call('GET', 'listings/queue')]).then(function(x){
      if(x[0].code === 401){ state.innerHTML = 'Please <a href="../">sign in</a> first.'; state.className = 'notice warn'; return; }
      rows($('mine'), x[0].j.listings || [], true);
      rows($('queue'), x[1].j.listings || [], false);
      state.hidden = true; $('lists').hidden = false;
    }).catch(function(){ note(state, 'This page is not available on this copy of the site.', 'warn'); });
  }
  function rows(box, list, mine){
    box.innerHTML = '';
    if(!list.length){ box.appendChild(el('p', mine ? 'You have not added a listing yet.' : 'Nothing is waiting.', 'muted')); return; }
    list.forEach(function(l){
      var row = el('div', '', 'listing-row'), r = l.record;
      row.appendChild(el('b', r.title));
      row.appendChild(el('p', LABEL[l.status] || l.status, 'small'));
      if(l.note) row.appendChild(el('p', l.note, 'small muted'));
      var src = el('a', 'Open the provider\u2019s page'); src.href = r.source_url; src.rel = 'noopener noreferrer'; src.target = '_blank';
      row.appendChild(src);
      var btns = el('div', '', 'btns');
      if(mine && l.status !== 'archived'){ var e = el('button', 'Edit', 'btn small'); e.type = 'button'; e.onclick = function(){ open(l); }; btns.appendChild(e); }
      if(l.status === 'review'){
        var ok = el('label', '', 'check'), box2 = document.createElement('input'); box2.type = 'checkbox';
        ok.appendChild(box2); ok.appendChild(document.createTextNode(' I opened this page today and it says what the listing says.'));
        var v = el('button', 'Verify and publish', 'btn small solid'); v.type = 'button';
        var msg = el('p', '', 'small'); msg.setAttribute('aria-live', 'polite');
        v.onclick = function(){
          if(!box2.checked){ msg.textContent = 'Tick the box first.'; return; }
          call('POST', 'listings/' + l.id + '/verify', {confirm: true, version: l.version}).then(function(res){
            msg.textContent = res.j.message || res.j.error || ((res.j.problems || []).join('; '));
            if(res.code === 200) setTimeout(load, 800);
          });
        };
        row.appendChild(ok); btns.appendChild(v); row.appendChild(btns); row.appendChild(msg);
      } else row.appendChild(btns);
      box.appendChild(row);
    });
  }

  function f(n){ return form.elements[n]; }
  function codes(s){ return (s || '').toUpperCase().split(/[\s,;]+/).filter(Boolean); }
  function slug(s){ return (s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70); }
  function open(l){
    editing = l; form.reset(); summary.hidden = true; done.hidden = true;
    $('listing-title').textContent = l ? 'Edit ' + l.record.title : 'Add a listing';
    if(l){
      var r = l.record, d = (r.dates || {}).deadline;
      ['title', 'summary', 'type', 'apply_url', 'source_url', 'format'].forEach(function(k){ f(k).value = r[k] || ''; });
      f('provider.name').value = (r.provider || {}).name || ''; f('provider.url').value = (r.provider || {}).url || '';
      f('location.countries').value = ((r.location || {}).countries || []).join(', ');
      f('audience.age_min').value = (r.audience || {}).age_min || ''; f('audience.age_max').value = (r.audience || {}).age_max || '';
      ['residence', 'nationality'].forEach(function(k){ f(k + '.mode').value = (r[k] || {}).mode || 'unknown'; f(k + '.countries').value = ((r[k] || {}).countries || []).join(', '); });
      f('deadline_kind').value = d ? 'date' : ((r.dates || {}).rolling ? 'rolling' : 'none');
      if(d){ f('deadline.date').value = d.date || ''; f('deadline.time').value = d.time || ''; f('deadline.tz').value = d.tz || ''; }
      Object.keys(r.costs || {}).forEach(function(k){ if(f('costs.' + k)) f('costs.' + k).value = r.costs[k].status; });
      f('funding.type').value = (r.funding || {}).type || 'unknown'; f('fee_waiver.available').value = (r.fee_waiver || {}).available || 'unknown';
      (r.evidence || []).slice(0, 4).forEach(function(e, i){ f('ev' + i + '.fact').value = e.fact || ''; f('ev' + i + '.quote').value = e.quote || ''; f('ev' + i + '.url').value = e.url || ''; });
    }
    form.hidden = false; f('title').focus();
  }
  function record(){
    var base = editing ? JSON.parse(JSON.stringify(editing.record)) : {interests: [], languages: ['en'], accessibility: null, commitment: '', editor_notes: ''};
    var r = base;
    ['title', 'summary', 'type', 'apply_url', 'source_url', 'format'].forEach(function(k){ r[k] = f(k).value.trim(); });
    r.id = editing ? editing.id : slug(r.title);
    r.provider = {name: f('provider.name').value.trim(), url: f('provider.url').value.trim() || null};
    r.location = Object.assign({city: '', notes: ''}, r.location || {}, {countries: codes(f('location.countries').value)});
    var num = function(n){ var v = parseInt(f(n).value, 10); return isNaN(v) ? null : v; };
    r.audience = Object.assign({stages: [], notes: ''}, r.audience || {}, {age_min: num('audience.age_min'), age_max: num('audience.age_max')});
    ['residence', 'nationality'].forEach(function(k){ r[k] = Object.assign({notes: ''}, r[k] || {}, {mode: f(k + '.mode').value, countries: codes(f(k + '.countries').value)}); });
    var kind = f('deadline_kind').value, dates = Object.assign({opens: null, starts: null, ends: null, notes: ''}, r.dates || {});
    dates.deadline = kind === 'date' ? {date: f('deadline.date').value, time: f('deadline.time').value || '23:59', tz: f('deadline.tz').value.trim()} : null;
    dates.rolling = kind === 'rolling';
    r.dates = dates;
    var costs = r.costs || {};
    [].forEach.call(form.querySelectorAll('select[name^="costs."]'), function(s){ var k = s.name.slice(6); costs[k] = Object.assign({notes: ''}, costs[k] || {}, {status: s.value}); });
    r.costs = costs;
    r.funding = Object.assign({covers: [], paid_as: 'unknown', notes: ''}, r.funding || {}, {type: f('funding.type').value});
    r.fee_waiver = Object.assign({notes: ''}, r.fee_waiver || {}, {available: f('fee_waiver.available').value});
    r.evidence = [0, 1, 2, 3].map(function(i){ return {fact: f('ev' + i + '.fact').value.trim(), quote: f('ev' + i + '.quote').value.trim(), url: f('ev' + i + '.url').value.trim()}; })
      .filter(function(e){ return e.quote; });
    return r;
  }
  $('add').onclick = function(){ open(null); };
  $('cancel').onclick = function(){ form.hidden = true; editing = null; };
  form.addEventListener('submit', function(e){
    e.preventDefault(); summary.hidden = true;
    var verify = f('verify').checked, rec = record();
    if(!rec.id){ note(summary, 'Give the listing a title.', 'bad'); summary.focus(); return; }
    var req = editing ? call('POST', 'listings/' + editing.id, {record: rec, version: editing.version, verify: verify, confirm: verify})
                      : call('POST', 'listings', {record: rec, verify: verify, confirm: verify});
    [].forEach.call(form.querySelectorAll('button'), function(b){ b.disabled = true; });
    req.then(function(r){
      if(r.code === 200){ form.hidden = true; editing = null; note(done, r.j.message, r.j.listing.status === 'published' ? 'ok' : 'warn'); done.focus(); load(); return; }
      summary.textContent = r.j.error + (r.j.problems ? ' ' + r.j.problems.join('; ') + '.' : '');
      summary.className = 'notice bad'; summary.hidden = false; summary.focus();
    }).catch(function(){ note(summary, 'The connection failed. Nothing was saved.', 'bad'); })
      .then(function(){ [].forEach.call(form.querySelectorAll('button'), function(b){ b.disabled = false; }); });
  });
  load();
})();
