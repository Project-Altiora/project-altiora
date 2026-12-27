/* Find opportunities and Volunteer.
   The cards are already in the page, so the list works without this script.
   This script filters, sorts, explains why each card shows, keeps the filters in the address
   (never the age or the country), and keeps a shortlist in this browser only. */
(function(){
  var KEY = 'altiora-saved', form = document.getElementById('filters'), cardsBox = document.getElementById('cards'), forget = document.getElementById('forget');
  function forgotten(){ forget.textContent = T('Deleted. Nothing from this site is stored in this browser now.'); }
  if(!form || !cardsBox){
    if(forget) forget.addEventListener('click', function(){ try { localStorage.removeItem(KEY); } catch(e) {} forgotten(); });
    return;
  }
  var S = window.AltioraSearch, DL = window.AltioraDeadline, D = JSON.parse(document.getElementById('page-data').textContent);
  var byId = {}; D.opps.forEach(function(o){ byId[o.id] = o; });
  var cards = [].slice.call(cardsBox.querySelectorAll('.opp'));
  var $ = function(id){ return document.getElementById(id); };
  var countEl = $('count'), emptyEl = $('empty'), suggestEl = $('suggest'), sortEl = $('sort');
  var countryName = {}, countries = [].slice.call(form.live.options, 1).map(function(x){ countryName[x.value] = x.textContent; return {code: x.value, name: x.textContent, aliases: D.aliases[x.value] || []}; });
  var STATUS_LABEL = {open:'Open now', rolling:'Open all year', upcoming:'Opens soon', closed:'Closed', unconfirmed:'Dates not announced'};
  var STATUS_TONE = {open:'ok', rolling:'ok', upcoming:'warn', closed:'bad', unconfirmed:'warn'};
  var ORDER = {open:0, rolling:1, upcoming:2, unconfirmed:3, closed:4};
  var FUNDING = {full:'Fully funded', partial:'Partly funded', none:'No funding', unknown:'Not stated'};

  /* ---- storage that never breaks the page ---- */
  var store = (function(){
    /* nothing is written until the visitor presses Save (the cookies page says so) */
    var mem = {}, me = {
      ok: true,
      get: function(k){ var s = mem[k]; try { if(s === undefined) s = localStorage.getItem(k); } catch(e) { me.ok = false; } try { return JSON.parse(s || 'null'); } catch(e) { return null; } },
      set: function(k, v){ var s = JSON.stringify(v); try { localStorage.setItem(k, s); delete mem[k]; me.ok = true; } catch(e) { me.ok = false; mem[k] = s; } },
      del: function(k){ delete mem[k]; try { localStorage.removeItem(k); } catch(e) {} }
    };
    return me;
  })();
  var saved = (store.get(KEY) || []).filter(function(id){ return byId[id]; });
  var compare = [];
  var showOnly = null; /* 'saved' when the visitor asks to see only saved listings */

  var FACTS = ['who', 'age', 'where', 'cost', 'deadline'];
  cards.forEach(function(card){
    var o = byId[card.getAttribute('data-id')], title = card.querySelector('h3 a');
    if(!o) return;
    o.title = title.textContent; o.lang = (title.querySelector('[lang]') || {}).lang; o.provider = card.querySelector('.by').textContent; o.summary = card.querySelector('.sum').textContent;
    [].forEach.call(card.querySelectorAll('.facts-row>span'), function(s, i){ o[FACTS[i]] = s.textContent.slice(s.firstElementChild.textContent.length).trim(); });
    o.kind = card.querySelector('.badge:not([data-status-badge])').textContent;
    [['[data-save]', 's-'], ['[data-compare]', 'c-']].forEach(function(b){
      var e = card.querySelector(b[0]);
      e.id = b[1] + o.id; e.setAttribute('aria-labelledby', e.id + ' ' + title.id);
    });
  });

  /* ---- status worked out again in the browser, so a page built days ago stays right ---- */
  var now = Date.now();
  function facts(o){ return {deadline_utc: o.derived.deadline_utc, opens_utc: o.derived.opens_utc, rolling: o.rolling, opens: o.opens}; }
  D.opps.forEach(function(o){ o.status = DL.status(facts(o), now); var c = D.deadlines && DL.countdown(facts(o), now); o.soon = !!(c && c.soon); });
  cards.forEach(function(card){
    var o = byId[card.getAttribute('data-id')], b = card.querySelector('[data-status-badge]');
    if(!o) return;
    if(D.deadlines){ DL.paint(card.querySelector('.opp-top'), facts(o), now, true); return; }
    if(b && o.status !== o.derived.status){ b.textContent = T(STATUS_LABEL[o.status]); b.className = 'badge ' + STATUS_TONE[o.status]; }
  });
  [].forEach.call(document.querySelectorAll('[data-star]'), function(star){
    var o = byId[star.getAttribute('data-star')];
    if(o && o.status !== o.derived.status) star.querySelector('[data-star-status]').textContent = T(STATUS_LABEL[o.status]);
  });

  /* ---- read and write the filters ---- */
  function whole(v){ return parseInt(S.digits(v), 10) || null; }
  function read(){
    var fd = new FormData(form);
    return { q: (fd.get('q') || '').trim(), live: fd.get('live') || '', age: whole(fd.get('age')),
      where: fd.get('where') || '', language: fd.get('language') || '', type: fd.getAll('type'), cost: fd.getAll('cost'), open: !!fd.get('open'),
      sort: sortEl ? sortEl.value : '' };
  }
  function write(st){
    form.q.value = st.q || ''; form.live.value = st.live || ''; form.age.value = st.age || '';
    [].forEach.call(form.querySelectorAll('[name=where]'), function(r){ r.checked = r.value === (st.where || ''); });
    [].forEach.call(form.querySelectorAll('[name=type]'), function(c){ c.checked = st.type.indexOf(c.value) > -1; });
    [].forEach.call(form.querySelectorAll('[name=cost]'), function(c){ c.checked = st.cost.indexOf(c.value) > -1; });
    if(D.languages) form.elements.language.value = st.language || '';
    form.elements.open.checked = !!st.open; if(sortEl) sortEl.value = st.sort || '';
  }
  function fromUrl(){
    var p = new URLSearchParams(location.search), own = new URLSearchParams(location.hash.slice(1)), had = read();
    var st = { q: p.get('q') || '', live: p.get('live') || own.get('live') || had.live, age: whole(p.get('age') || own.get('age')) || had.age, where: p.get('where') || '',
      language: D.languages && D.languages[p.get('language')] ? p.get('language') : '',
      type: p.getAll('type'), cost: p.getAll('cost'), open: p.get('open') === '1', sort: p.get('sort') || '' };
    if(D.mode === 'volunteer') st.type = ['volunteering'];
    if(st.live && !countryName[st.live]) st.live = '';
    return st;
  }
  function address(st, own){
    var p = new URLSearchParams(location.search), hash = /[#&](live|age)=/.test(location.hash) ? '' : location.hash, mine = new URLSearchParams();
    ['q','live','age','where','language','type','cost','open','sort'].forEach(function(k){p.delete(k)});
    if(st.q) p.set('q', st.q);
    if(own){ if(st.live) mine.set('live', st.live); if(st.age) mine.set('age', st.age); hash = '#' + mine; }
    if(st.where) p.set('where', st.where); if(st.language) p.set('language', st.language); st.type.forEach(function(t){ p.append('type', t); });
    st.cost.forEach(function(c){ p.append('cost', c); }); if(st.open) p.set('open', '1'); if(st.sort) p.set('sort', st.sort);
    var s = p.toString();
    return location.pathname + (s ? '?' + s : '') + hash;
  }
  var nav = window.navigation && navigation.currentEntry && navigation.updateCurrentEntry ? navigation : null;
  function kept(){ return nav && nav.currentEntry.getState() || {}; }
  function keep(more){ if(nav) try { nav.updateCurrentEntry({state: Object.assign(kept(), more)}); } catch(e) {} }
  function toUrl(st, shown){
    var to = address(st), mine = kept();
    if(to !== location.pathname + location.search + location.hash) try { history.replaceState(history.state, '', to); } catch(e) {}
    mine.home = location.pathname;
    mine.list = shown.map(function(o){ return [o.id, o.title, o.provider, o.lang]; });
    keep(mine);
    $('own-link').hidden = !(st.age || st.live); $('own-text').hidden = true; $('own-said').textContent = '';
    if(st.age || st.live) $('own-copy').textContent = st.age && st.live ? T('Copy a link with your age and country') : st.age ? T('Copy a link with your age') : T('Copy a link with your country');
  }
  $('own-copy').addEventListener('click', function(){
    var url = location.origin + address(read(), true), box = $('own-text');
    function done(ok){
      box.hidden = ok; $('own-said').textContent = ok ? T('Copied') : T('Select the text and copy it');
      if(!ok){ box.value = url; box.focus(); box.select(); }
    }
    if(navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(function(){ done(true); }, function(){ done(false); }); else done(false);
  });

  /* ---- one listing against the filters: a yes or no, the reasons it fits, and what stopped it ---- */
  function test(o, st, words){
    var why = [], fail = [];
    if(words.rest.length){
      var text = [o.title, o.provider, o.summary, o.type, o.interests, o.where, o.who, o.search].join(' ');
      if(S.matches(text, words.rest)) why.push(T('matches {}', '\u201c' + words.rest.join(' ') + '\u201d')); else fail.push('q');
    }
    if(st.type.length){ if(st.type.indexOf(o.type) > -1) why.push(o.type === 'volunteering' ? T('a volunteering role') : T('the kind you chose')); else fail.push('type'); }
    if(st.age){
      var lo = o.age_min, hi = o.age_max;
      if((lo && st.age < lo) || (hi && st.age > hi)) fail.push('age');
      else if(lo || hi) why.push(T('fits age {}', st.age));
      else why.push(T('no age limit stated, so check the official page'));
    }
    if(st.live){
      if(o.residence === 'list' && (o.countries || []).indexOf(st.live) < 0) fail.push('live');
      else if(o.residence === 'list') why.push(T('open to people living in {}', countryName[st.live]));
      else if(o.residence === 'any') why.push(T('open to people living anywhere'));
      else why.push(T('where you must live is not stated, so check'));
    }
    if(st.where === 'online'){ if(o.format === 'online') why.push(T('online')); else fail.push('where'); }
    if(st.where === 'near'){
      if(!st.live) {} else if((o.location || []).indexOf(st.live) > -1 || o.format === 'online') why.push(o.format === 'online' ? T('online, so you can join from {}', countryName[st.live]) : T('takes place in {}', countryName[st.live]));
      else fail.push('where');
    }
    if(st.language){ if(o.languages.indexOf(st.language) > -1) why.push(T('run in {}', D.languages[st.language])); else fail.push('language'); }
    var d = o.derived;
    st.cost.forEach(function(c){
      if(c === 'free'){ if(d.no_required_spending) why.push(T('no costs')); else fail.push('cost'); }
      if(c === 'noappfee'){ if(d.no_application_fee) why.push(T('free to apply')); else fail.push('cost'); }
      if(c === 'waiver'){ if(['yes','conditional'].indexOf(d.fee_waiver) > -1) why.push(T('offers a fee waiver')); else fail.push('cost'); }
      if(c === 'funded'){ if(d.fully_funded) why.push(T('fully funded')); else fail.push('cost'); }
    });
    if(st.open){ if(o.status === 'open' || o.status === 'rolling') why.push(o.status === 'rolling' ? T('open all year') : T('open now')); else fail.push('open'); }
    if(showOnly === 'saved' && saved.indexOf(o.id) < 0) fail.push('saved');
    return { ok: !fail.length, why: why, fail: fail };
  }

  var lastState = null, sky = window.AltioraSky, saying, heard = countEl.textContent;
  function apply(push){
    var st = read(); lastState = st;
    var words = S.understand(st.q, countries);
    S.needNow($('now'), S.urgent(st.q), words.place);
    /* words that name a kind or a cost act like the boxes, without ticking them */
    var eff = JSON.parse(JSON.stringify(st));
    words.kinds.forEach(function(k){ if(eff.type.indexOf(k) < 0) eff.type.push(k); });
    words.costs.forEach(function(c){ if(eff.cost.indexOf(c) < 0) eff.cost.push(c); });
    if(words.kinds.length && st.type.length) eff.type = st.type.concat(words.kinds);
    var shown = [], failCounts = {};
    D.opps.forEach(function(o){
      var r = test(o, eff, words); o._r = r;
      if(r.ok) shown.push(o); else r.fail.forEach(function(f){ failCounts[f] = (failCounts[f] || 0) + 1; });
    });
    /* in volunteer mode, only volunteering cards are in the page */
    var inPage = {}; cards.forEach(function(c){ inPage[c.getAttribute('data-id')] = c; });
    shown = shown.filter(function(o){ return inPage[o.id]; });
    var sort = st.sort;
    shown.sort(function(a, b){
      if(sort === 'az') return a.title.localeCompare(b.title);
      if(sort === 'deadline'){
        var x = a.derived.deadline_utc && a.status !== 'closed' ? Date.parse(a.derived.deadline_utc) : Infinity;
        var y = b.derived.deadline_utc && b.status !== 'closed' ? Date.parse(b.derived.deadline_utc) : Infinity;
        return x - y || a.title.localeCompare(b.title);
      }
      if(D.deadlines && a.status === b.status){
        var key = a.status === 'open' ? 'deadline_utc' : a.status === 'upcoming' ? 'opens_utc' : null;
        if(key && a.derived[key] && b.derived[key]) return Date.parse(a.derived[key]) - Date.parse(b.derived[key]) || a.title.localeCompare(b.title);
      }
      return ORDER[a.status] - ORDER[b.status] || a.title.localeCompare(b.title);
    });
    cards.forEach(function(c){ c.hidden = true; });
    shown.forEach(function(o){
      var c = inPage[o.id]; c.hidden = false; cardsBox.appendChild(c);
      var w = c.querySelector('[data-why]');
      if(w) w.textContent = o._r.why.length ? T('Shown because it is {}.', o._r.why.join(T(', '))) : '';
    });
    var total = cards.length;
    countEl.textContent = shown.length === total ? T(total === 1 ? '{} listing' : '{} listings', total)
      : T(total === 1 ? '{} of {} listing' : '{} of {} listings', shown.length, total);
    $('tally').textContent = countEl.textContent;
    if(D.languages) silent(st, inPage);
    place(words, st);
    empty(shown.length, failCounts, st, total, words.unread);
    toUrl(st, shown);
    syncButtons();
    if(sky){
      sky.show(shown.length < total ? new Set(shown.map(function(o){ return o.id; })) : null);
      $('echo').textContent = countEl.textContent;
      $('echo').hidden = shown.length === total;
    }
    clearTimeout(saying);
    saying = setTimeout(function(){ if(heard !== countEl.textContent) $('said').textContent = heard = countEl.textContent; }, 500);
  }

  function silent(st, inPage){
    var n = D.opps.filter(function(o){ return st.language && inPage[o.id] && !o.languages.length && o._r.fail.length === 1; }).length, note = $('language-note');
    note.hidden = !n;
    note.textContent = n === 1 ? T('1 more listing fits but does not say which language it runs in.') : n ? T('{} more listings fit but do not say which language they run in.', n) : '';
  }

  /* ---- a place typed into the search box: offer it as where they live, never assume ---- */
  function place(words, st){
    suggestEl.innerHTML = ''; suggestEl.hidden = true;
    if(words.place && st.live !== words.place.code){
      var p = document.createElement('p'); p.className = 'notice';
      p.appendChild(document.createTextNode(T('Do you live in {}?', words.place.name) + ' '));
      var b = document.createElement('button'); b.type = 'button'; b.className = 'link-btn';
      b.textContent = T('Yes, show what I can apply for from {}', words.place.name);
      b.addEventListener('click', function(){
        form.live.value = words.place.code;
        form.q.value = words.without; filter(); form.live.focus();
      });
      p.appendChild(b);
      var small = document.createElement('span'); small.className = 'small muted';
      small.textContent = ' ' + T('Listings in or about {} are still shown. We never treat where you live as your citizenship.', words.place.name);
      p.appendChild(small);
      suggestEl.appendChild(p); suggestEl.hidden = false;
    }
  }

  /* ---- nothing matched: say which filter emptied the list and offer one-tap ways out ---- */
  var LABEL = { q: T('Remove your search words'), type: T('Remove the kind of listing'), age: T('Remove your age'), live: T('Remove where you live'), where: T('Remove where it happens'), language: T('Remove the language'), cost: T('Remove the cost filters'), open: T('Remove \u201copen now\u201d'), saved: T('Remove saved only') };
  function empty(n, failCounts, st, total, unread){
    emptyEl.innerHTML = ''; emptyEl.hidden = n > 0;
    if(n > 0 || !total){ emptyEl.hidden = true; return; }
    var h = document.createElement('h3');
    h.textContent = total ? T('Nothing matches all of those.') : T('No listings are published yet.');
    emptyEl.appendChild(h);
    var p = document.createElement('p');
    p.textContent = T('Try removing one filter. These would bring listings back:'); emptyEl.appendChild(p);
    if(unread || (st.q && document.documentElement.lang !== 'en')){
      var ar = document.createElement('p'); ar.className = 'notice';
      ar.textContent = T('Listings are written in English for now, so search in English, for example "scholarship", "volunteering" or "Egypt".');
      emptyEl.insertBefore(ar, p);
    }
    var row = document.createElement('div'); row.className = 'btns';
    ['q','cost','open','where','language','type','age','live','saved'].forEach(function(k){
      if(!failCounts[k]) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn small';
      b.textContent = LABEL[k];
      b.addEventListener('click', function(){ relax(k); });
      row.appendChild(b);
    });
    var all = document.createElement('button'); all.type = 'button'; all.className = 'btn small dark'; all.textContent = T('Show everything');
    all.addEventListener('click', function(){ showOnly = null; write({q:'',live:'',age:null,where:'',type:D.mode==='volunteer'?['volunteering']:[],cost:[],open:false,sort:''}); filter(); countEl.focus({preventScroll:true}); });
    row.appendChild(all); emptyEl.appendChild(row);
    if(D.directories){
      var more = document.createElement('p'); more.className = 'small';
      more.innerHTML = '<a href="' + D.prefix + 'help/#directories">' + T('See the official directories') + '</a>';
      emptyEl.appendChild(more);
    }
  }
  function relax(k){
    var st = read(), left = S.understand(st.q, countries).minus;
    if(k === 'q') st.q = ''; if(k === 'cost'){ st.cost = []; st.q = left.costs; } if(k === 'open') st.open = false; if(k === 'where') st.where = ''; if(k === 'language') st.language = '';
    if(k === 'type'){ st.type = []; st.q = left.kinds; } if(k === 'age') st.age = null; if(k === 'live') st.live = ''; if(k === 'saved') showOnly = null;
    write(st); filter(); countEl.focus({preventScroll:true});
  }

  /* ---- save and compare ---- */
  function syncButtons(){
    cards.forEach(function(c){
      var id = c.getAttribute('data-id'), s = c.querySelector('[data-save]'), m = c.querySelector('[data-compare]');
      if(s){ var on = saved.indexOf(id) > -1; s.setAttribute('aria-pressed', on); s.textContent = on ? T('Saved') : T('Save'); }
      if(m){ var on2 = compare.indexOf(id) > -1; m.setAttribute('aria-pressed', on2); m.textContent = on2 ? T('In compare') : T('Compare'); }
    });
    var tray = $('tray'), t = $('tray-text');
    var bits = [], ahead = savedAhead();
    if(saved.length) bits.push(T('{} saved', saved.length));
    if(D.deadlines && saved.length){
      var soon = ahead.filter(function(o){ return o.soon; }).length;
      bits.push(soon === 1 ? T('1 closes within {} days', DL.SOON_DAYS) : T('{} close within {} days', soon, DL.SOON_DAYS));
    }
    if(compare.length) bits.push(T(compare.length < 2 ? '{} to compare (pick one more)' : '{} to compare', compare.length));
    tray.hidden = !bits.length;
    t.textContent = bits.join(' \u00b7 ') + (store.ok ? '' : ' ' + T('(this browser blocks saving, so the list goes when you leave)'));
    $('show-saved').hidden = !saved.length; $('clear-saved').hidden = !saved.length;
    $('show-saved').textContent = showOnly === 'saved' ? T('Show all') : T('Show saved');
    $('show-compare').hidden = compare.length < 2;
    if(D.deadlines) $('saved-ics').hidden = !ahead.length;
  }
  function savedAhead(){
    return saved.map(function(id){ return byId[id]; }).filter(function(o){ return o && o.derived.deadline_utc && (o.status === 'open' || o.status === 'upcoming'); });
  }
  if(D.deadlines) $('saved-ics').addEventListener('click', function(){
    var list = savedAhead().map(function(o){ return {id: o.id, title: o.title, apply_url: o.apply_url, deadline_utc: o.derived.deadline_utc}; });
    DL.download(DL.calendar(list, Date.now()), 'altiora-saved-deadlines.ics');
  });
  cardsBox.addEventListener('click', function(e){
    var s = e.target.closest('[data-save]'), m = e.target.closest('[data-compare]');
    if(s){ var id = s.closest('.opp').getAttribute('data-id'), i = saved.indexOf(id); if(i > -1) saved.splice(i, 1); else saved.push(id); store.set(KEY, saved); syncButtons(); }
    if(m){ var id2 = m.closest('.opp').getAttribute('data-id'), j = compare.indexOf(id2);
      if(j > -1) compare.splice(j, 1); else { if(compare.length >= 3) compare.shift(); compare.push(id2); }
      syncButtons(); }
  });
  var fold = $('tray-open');
  function unfold(on){
    var held = !on && $('tray-more').contains(document.activeElement) && fold.offsetWidth;
    $('tray').classList.toggle('open', on); fold.setAttribute('aria-expanded', on);
    if(held) fold.focus();
  }
  fold.addEventListener('click', function(){ unfold(!$('tray').classList.contains('open')); });
  document.addEventListener('click', function(e){ if(!$('tray').contains(e.target)) unfold(false); });
  $('tray').addEventListener('keydown', function(e){ if(e.key === 'Escape') unfold(false); });
  $('tray').addEventListener('focusout', function(e){ if(e.relatedTarget && !this.contains(e.relatedTarget)) unfold(false); });
  $('show-saved').addEventListener('click', function(){ showOnly = showOnly === 'saved' ? null : 'saved'; unfold(false); filter(); });
  $('clear-saved').addEventListener('click', function(){ saved = []; store.del(KEY); showOnly = null; unfold(false); filter(); });
  forget.addEventListener('click', function(){
    saved = []; compare = []; store.del(KEY); showOnly = null; apply();
    forgotten();
  });
  var box = $('compare-box');
  $('show-compare').addEventListener('click', function(){
    var rows = [[T('Kind'), function(o){ return o.kind; }], [T('Status'), function(o){ return T(STATUS_LABEL[o.status]); }],
      [T('Deadline'), function(o){ return o.deadline; }], [T('Who'), function(o){ return o.who; }], [T('Age'), function(o){ return o.age; }],
      [T('Where'), function(o){ return o.where; }], [T('Cost'), function(o){ return o.cost; }],
      [T('Funding'), function(o){ return T(FUNDING[o.funding] || FUNDING.unknown); }]];
    var list = compare.map(function(id){ return byId[id]; }), slim = matchMedia('(max-width:640px)').matches;
    var t = document.createElement('table'), thead = t.createTHead().insertRow();
    t.className = 'compare'; if(!slim) thead.insertCell();
    list.forEach(function(o){ var th = document.createElement('th'); th.scope = 'col'; var a = document.createElement('a'); a.href = D.prefix + 'opportunities/' + o.id + '/'; a.textContent = o.title; th.appendChild(a); thead.appendChild(th); });
    rows.forEach(function(r){ var tb = t.createTBody(), tr = tb.insertRow(), th = document.createElement('th'); th.scope = slim ? 'rowgroup' : 'row'; th.textContent = r[0]; tr.appendChild(th);
      if(slim){ th.colSpan = list.length; tr = tb.insertRow(); }
      list.forEach(function(o){ tr.insertCell().textContent = r[1](o); }); });
    var wrap = $('compare-table'); wrap.innerHTML = ''; wrap.appendChild(t);
    if(box.showModal) box.showModal(); else box.setAttribute('open', '');
    $('compare-close').focus();
  });
  $('compare-close').addEventListener('click', function(){ if(box.close) box.close(); else box.removeAttribute('open'); $('show-compare').focus(); });

  /* ---- the tide: how the list changes when a filter does ---- */
  var finder = form.closest('.finder'), root = document.documentElement;
  function fetchTide(){
    if(root.hasAttribute('data-light') || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    var s = document.createElement('script');
    s.src = new URL(D.tide, document.querySelector('link[rel=icon]').href);
    document.head.appendChild(s);
  }
  ['pointerover', 'pointerdown', 'focusin'].forEach(function(k){ finder.addEventListener(k, function(){ if(fetchTide) fetchTide(); fetchTide = null; }, {passive:true}); });
  function sift(change, before){
    if(window.AltioraTide) window.AltioraTide(change, before); else change();
  }
  function showing(){ return [].slice.call(cardsBox.children).filter(function(c){ return !c.hidden; }); }
  function arrangement(){ return showing().map(function(c){ return {card: c, why: c.querySelector('[data-why]').textContent}; }); }
  function filter(){
    var was = showing();
    sift(function(){
      apply();
      var over = $('found').getBoundingClientRect().top - parseFloat(getComputedStyle(form).top), now = showing();
      if(form.classList.contains('stays') && over < -4 && (was.length !== now.length || was.some(function(c){ return c.hidden; }))) window.scrollBy({top: over, behavior: 'instant'});
    });
    if(cardsBox.getBoundingClientRect().top < innerHeight - 80) opened = arrangement();
  }

  /* ---- mobile: the search box stays, the other filters fold away behind a button ---- */
  var tog = $('filters-toggle'), tally = $('tally'), opened = null;
  function panel(open){ form.classList.toggle('closed', !open); tog.setAttribute('aria-expanded', open); }
  function shut(e){
    if(e) e.preventDefault();
    function fold(){ panel(false); $('found').scrollIntoView({block:'start', behavior:'instant'}); }
    var was = opened, now = showing(), same = was.length === now.length && was.every(function(o, i){ return o.card === now[i]; });
    if(same) fold(); else sift(function(){ fold(); apply(); }, function(){
      fold(); emptyEl.hidden = !!was.length;
      cards.forEach(function(c){ c.hidden = true; });
      was.forEach(function(o){ o.card.hidden = false; o.card.querySelector('[data-why]').textContent = o.why; cardsBox.appendChild(o.card); });
    });
    countEl.focus({preventScroll:true});
  }
  if(!matchMedia('(min-width:961px)').matches) panel(false);
  tog.addEventListener('click', function(){
    if(!form.classList.contains('closed')) return shut();
    opened = arrangement();
    panel(true);
    form.scrollIntoView({block:'start', behavior:'instant'}); form.live.focus({preventScroll:true});
  });
  tally.addEventListener('click', shut);
  $('up').addEventListener('click', function(e){ e.preventDefault(); bring(form, form.live, 'start'); });
  form.addEventListener('keydown', function(e){ if(e.key === 'Escape' && tally.offsetWidth) shut(); });

  function stay(){ form.classList.toggle('stays', form.offsetHeight + parseFloat(getComputedStyle(form).top) + 16 <= innerHeight); }
  new ResizeObserver(stay).observe(form);
  window.addEventListener('resize', stay);

  /* ---- events ---- */
  var timer;
  function typed(e){ clearTimeout(timer); timer = setTimeout(apply, e.target.name === 'q' && !sky ? 200 : 0); }
  function bring(to, focus, block){
    focus.focus({preventScroll:true});
    to.scrollIntoView({block: block, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'});
  }
  function lead(e){ e.preventDefault(); clearTimeout(timer); apply(); bring($('found'), countEl, 'start'); }
  [form.q, form.age].forEach(function(x){ x.addEventListener('input', typed); });
  form.addEventListener('change', function(e){ if(e.target.type === 'search' || e.target.type === 'text') return; filter(); });
  form.addEventListener('submit', lead);
  if($('echo')) $('echo').addEventListener('click', lead);
  if($('again')) $('again').addEventListener('click', function(e){ e.preventDefault(); bring(form.q.closest('.ask'), form.q, 'center'); });
  form.addEventListener('reset', function(e){
    e.preventDefault(); showOnly = null;
    write({q:'', live:'', age:null, where:'', type: D.mode === 'volunteer' ? ['volunteering'] : [], cost:[], open:false, sort:''}); filter();
  });
  if(sortEl) sortEl.addEventListener('change', function(){ apply(); });
  function restore(){
    clearTimeout(timer);
    write(fromUrl());
    apply();
  }
  /* ---- back from a listing: the one shown last is in sight and has the focus ---- */
  var met = false, fresh = true;
  function returned(){
    if(met) return;
    met = true;
    var act = nav && nav.activation, was = act && act.from && act.navigationType === 'traverse' && act.from.getState(), o = was && byId[was.listing], mine = kept();
    if(!o || box.open) return;
    var card = $('o-' + o.id), star = mine.star && document.querySelector('[data-star="' + o.id + '"]'), door = star || card;
    if(!card || card.hidden) return;
    if(fresh && mine.y >= 0){ history.scrollRestoration = 'manual'; window.scrollTo({top:mine.y, behavior:'instant'}); }
    var at = door.getBoundingClientRect();
    if(at.bottom < 80 || at.top > innerHeight - 80) door.scrollIntoView({block:'center', behavior:'instant'});
    if(!door.contains(document.activeElement)) (star || $('t-' + o.id)).focus({preventScroll:true, focusVisible:!!was.keys});
  }
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href]');
    if(a) keep({star: a.hasAttribute('data-star')});
  }, true);
  window.addEventListener('pageswap', function(){ keep({y: window.scrollY}); });
  ['arriving', 'pagereveal'].forEach(function(k){ window.addEventListener(k, returned); });
  window.addEventListener('pagehide', function(){ met = fresh = false; });
  window.addEventListener('popstate', restore);
  window.addEventListener('pageshow', function(e){
    var st = read();
    if(e.persisted) restore(); else if(st.live !== lastState.live || st.age !== lastState.age) apply();
    if(!('onpagereveal' in window)) returned();
    setTimeout(function(){ history.scrollRestoration = 'auto'; });
  });
  restore();
})();
